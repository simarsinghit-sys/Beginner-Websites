import { randomUUID } from "node:crypto";
import { getDb } from "../db/database.ts";
import {
  checkRateLimit,
  clearSessionCookie,
  generateToken,
  hashPassword,
  makeSessionCookie,
  signJwt,
  verifyPassword,
} from "../utils/security.ts";
import { cleanOptionalString, cleanString, isSafeUrl, isValidEmail, validatePassword } from "../utils/validation.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";
import { requireAuth } from "../middleware/auth.ts";

export function registerAuthRoutes(router: Router): void {
  router.post("/api/auth/register", async (ctx) => {
    if (!checkRateLimit(`reg:${ctx.clientIp}`, 20, 60_000)) {
      throw new HttpError(429, "Too many registration attempts. Please try again in a minute.");
    }
    const body = await ctx.json();
    const fullName = cleanString(body.fullName, 100);
    const email = cleanString(body.email, 200).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : password;
    const avatarUrl = cleanOptionalString(body.avatarUrl, 400) || "";
    const acceptTerms = Boolean(body.acceptTerms);

    if (fullName.length < 2) throw new HttpError(400, "Please enter your full name.");
    if (!isValidEmail(email)) throw new HttpError(400, "Please enter a valid email address.");
    const pwErr = validatePassword(password);
    if (pwErr) throw new HttpError(400, pwErr);
    if (password !== confirmPassword) throw new HttpError(400, "Passwords do not match.");
    if (!acceptTerms) throw new HttpError(400, "Please accept the Terms and Conditions to continue.");
    if (!isSafeUrl(avatarUrl)) throw new HttpError(400, "Invalid profile picture URL.");

    const db = getDb();
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) throw new HttpError(409, "An account with this email already exists.");

    const id = `u-${randomUUID()}`;
    const { hash, salt } = hashPassword(password);
    db.prepare(`
      INSERT INTO users (id, full_name, email, password_hash, password_salt, avatar_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, fullName, email, hash, salt, avatarUrl);

    // Welcome notification
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, body, link_path)
      VALUES (?, ?, 'welcome', 'Welcome to SkillSwap', 'Add skills you can teach and skills you want to learn to unlock smart peer matches.', '/profile')
    `).run(`n-${randomUUID()}`, id);

    const token = signJwt(id, email, "member");
    const user = { id, full_name: fullName, email, role: "member", avatar_url: avatarUrl, headline: "", bio: "", location: "", is_mentor: 0 };
    return jsonResponse({ user, token }, 201, { "Set-Cookie": makeSessionCookie(token, true) });
  });

  router.post("/api/auth/login", async (ctx) => {
    if (!checkRateLimit(`login:${ctx.clientIp}`, 30, 60_000)) {
      throw new HttpError(429, "Too many login attempts. Please wait a moment and try again.");
    }
    const body = await ctx.json();
    const email = cleanString(body.email, 200).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const remember = body.remember !== false;

    if (!email || !password) throw new HttpError(400, "Email and password are required.");

    const db = getDb();
    const row = db
      .prepare("SELECT id, full_name, email, password_hash, password_salt, role, avatar_url, headline, bio, location, is_mentor, availability, experience_years FROM users WHERE email = ?")
      .get(email) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash), String(row.password_salt))) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const token = signJwt(String(row.id), String(row.email), String(row.role), remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24);
    const { password_hash: _h, password_salt: _s, ...safeUser } = row;
    return jsonResponse({ user: safeUser, token }, 200, { "Set-Cookie": makeSessionCookie(token, remember) });
  });

  router.post("/api/auth/logout", () => {
    return jsonResponse({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
  });

  router.get("/api/auth/me", (ctx) => {
    if (!ctx.user) return jsonResponse({ user: null });
    const db = getDb();
    const user = db
      .prepare("SELECT id, full_name, email, role, headline, bio, location, avatar_url, experience_years, availability, is_mentor, email_notifications, created_at FROM users WHERE id = ?")
      .get(ctx.user.id) as Record<string, unknown> | undefined;
    if (!user) return jsonResponse({ user: null });

    const skills = db
      .prepare("SELECT id, skill_name, category, skill_type, proficiency, description FROM user_skills WHERE user_id = ? ORDER BY created_at DESC")
      .all(ctx.user.id);
    const unreadNotifications = (db
      .prepare("SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0")
      .get(ctx.user.id) as { c: number }).c;
    const unreadMessages = (db
      .prepare("SELECT COUNT(*) as c FROM messages WHERE recipient_id = ? AND is_read = 0")
      .get(ctx.user.id) as { c: number }).c;

    return jsonResponse({ user: { ...user, skills }, unreadNotifications, unreadMessages });
  });

  router.post("/api/auth/forgot-password", async (ctx) => {
    if (!checkRateLimit(`forgot:${ctx.clientIp}`, 10, 60_000)) {
      throw new HttpError(429, "Too many requests. Please try again later.");
    }
    const body = await ctx.json();
    const email = cleanString(body.email, 200).toLowerCase();
    if (!isValidEmail(email)) throw new HttpError(400, "Please enter a valid email address.");

    const db = getDb();
    const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
    // Always return generic success message to prevent account enumeration
    let devResetToken: string | undefined;
    if (user) {
      const token = generateToken(16);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      db.prepare("INSERT INTO password_resets (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)").run(
        `pr-${randomUUID()}`,
        user.id,
        token,
        expiresAt,
      );
      if (Deno.env.get("SKILLSWAP_ENV") !== "production") {
        devResetToken = token;
      }
    }
    return jsonResponse({
      message: "If an account exists for that email, a password reset link has been generated.",
      ...(devResetToken ? { devNote: "SMTP is not configured locally. Use this token to complete reset.", resetToken: devResetToken } : {}),
    });
  });

  router.post("/api/auth/reset-password", async (ctx) => {
    const body = await ctx.json();
    const token = cleanString(body.token, 128);
    const password = typeof body.password === "string" ? body.password : "";
    const pwErr = validatePassword(password);
    if (!token) throw new HttpError(400, "Reset token is required.");
    if (pwErr) throw new HttpError(400, pwErr);

    const db = getDb();
    const row = db
      .prepare("SELECT id, user_id, expires_at, used FROM password_resets WHERE token = ?")
      .get(token) as { id: string; user_id: string; expires_at: string; used: number } | undefined;
    if (!row || row.used || new Date(row.expires_at).getTime() < Date.now()) {
      throw new HttpError(400, "Reset token is invalid or has expired.");
    }
    const { hash, salt } = hashPassword(password);
    db.prepare("UPDATE users SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?").run(hash, salt, row.user_id);
    db.prepare("UPDATE password_resets SET used = 1 WHERE id = ?").run(row.id);
    return jsonResponse({ message: "Your password has been updated. You can now sign in." });
  });

  router.post("/api/auth/change-password", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const pwErr = validatePassword(newPassword);
    if (pwErr) throw new HttpError(400, pwErr);

    const db = getDb();
    const row = db.prepare("SELECT password_hash, password_salt FROM users WHERE id = ?").get(me.id) as { password_hash: string; password_salt: string };
    if (!verifyPassword(currentPassword, row.password_hash, row.password_salt)) {
      throw new HttpError(400, "Current password is incorrect.");
    }
    const { hash, salt } = hashPassword(newPassword);
    db.prepare("UPDATE users SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?").run(hash, salt, me.id);
    return jsonResponse({ ok: true, message: "Password updated successfully." });
  });
}
