import { randomUUID } from "node:crypto";
import { getDb } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";
import { clampInt, cleanString, isSafeUrl } from "../utils/validation.ts";

export function formatPublicUser(userId: string) {
  const db = getDb();
  const user = db
    .prepare(`
      SELECT id, full_name, headline, bio, location, avatar_url, experience_years, availability, is_mentor, created_at
      FROM users WHERE id = ?
    `)
    .get(userId) as Record<string, unknown> | undefined;
  if (!user) return null;

  const skills = db
    .prepare("SELECT id, skill_name, category, skill_type, proficiency, description FROM user_skills WHERE user_id = ? ORDER BY skill_type DESC, skill_name ASC")
    .all(userId);
  const coursesPublished = db
    .prepare(`
      SELECT id, title, slug, short_description, thumbnail_url, category, difficulty, duration_hours, rating_avg, rating_count, enrolment_count, status
      FROM courses WHERE instructor_id = ? AND status = 'published' ORDER BY created_at DESC
    `)
    .all(userId);
  const coursesCompleted = (db
    .prepare("SELECT COUNT(*) as c FROM enrolments WHERE user_id = ? AND progress_percent >= 100")
    .get(userId) as { c: number }).c;
  const ratingStats = db
    .prepare("SELECT COALESCE(AVG(rating), 0) as avg, COUNT(*) as count FROM reviews WHERE target_type = 'user' AND target_user_id = ?")
    .get(userId) as { avg: number; count: number };
  const reviews = db
    .prepare(`
      SELECT r.id, r.rating, r.comment, r.created_at, u.full_name as reviewer_name, u.avatar_url as reviewer_avatar, u.id as reviewer_id
      FROM reviews r JOIN users u ON u.id = r.reviewer_id
      WHERE r.target_type = 'user' AND r.target_user_id = ?
      ORDER BY r.created_at DESC LIMIT 20
    `)
    .all(userId);
  const exchangeHistory = db
    .prepare(`
      SELECT e.id, e.offered_skill, e.requested_skill, e.status, e.created_at,
             CASE WHEN e.requester_id = ? THEN r2.full_name ELSE r1.full_name END as partner_name,
             CASE WHEN e.requester_id = ? THEN r2.id ELSE r1.id END as partner_id
      FROM skill_exchange_requests e
      JOIN users r1 ON r1.id = e.requester_id
      JOIN users r2 ON r2.id = e.recipient_id
      WHERE (e.requester_id = ? OR e.recipient_id = ?) AND e.status IN ('accepted', 'in_progress', 'completed')
      ORDER BY e.updated_at DESC LIMIT 12
    `)
    .all(userId, userId, userId, userId);
  const roadmaps = db
    .prepare(`
      SELECT rp.roadmap_id, r.title, r.slug, r.category, rp.completed_topic_ids, r.stages_json
      FROM roadmap_progress rp JOIN roadmaps r ON r.id = rp.roadmap_id
      WHERE rp.user_id = ?
    `)
    .all(userId) as Array<Record<string, unknown>>;

  const formattedRoadmaps = roadmaps.map((rm) => {
    const stages = JSON.parse(String(rm.stages_json || "[]")) as Array<{ topics: Array<{ id: string }> }>;
    const total = stages.reduce((acc, st) => acc + st.topics.length, 0) || 1;
    const done = (JSON.parse(String(rm.completed_topic_ids || "[]")) as string[]).length;
    return {
      roadmap_id: rm.roadmap_id,
      title: rm.title,
      slug: rm.slug,
      category: rm.category,
      progress_percent: Math.round((done / total) * 100),
    };
  });

  return {
    ...user,
    skills,
    teach_skills: (skills as Array<{ skill_type: string }>).filter((s) => s.skill_type === "teach"),
    learn_skills: (skills as Array<{ skill_type: string }>).filter((s) => s.skill_type === "learn"),
    courses_published: coursesPublished,
    courses_completed: coursesCompleted,
    rating_avg: Number(ratingStats.avg || 0),
    rating_count: Number(ratingStats.count || 0),
    reviews,
    exchange_history: exchangeHistory,
    roadmaps: formattedRoadmaps,
  };
}

export function registerUserRoutes(router: Router): void {
  router.get("/api/users", (ctx) => {
    const q = (ctx.url.searchParams.get("q") || "").trim().toLowerCase();
    const category = (ctx.url.searchParams.get("category") || "").trim();
    const mentorsOnly = ctx.url.searchParams.get("mentors") === "true";

    const db = getDb();
    let sql = `
      SELECT id, full_name, headline, bio, location, avatar_url, experience_years, availability, is_mentor
      FROM users WHERE 1=1
    `;
    const params: string[] = [];
    if (mentorsOnly) sql += " AND is_mentor = 1";
    sql += " ORDER BY is_mentor DESC, created_at ASC";

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const enriched = rows
      .map((u) => {
        const skills = db
          .prepare("SELECT id, skill_name, category, skill_type, proficiency, description FROM user_skills WHERE user_id = ?")
          .all(String(u.id)) as Array<{ skill_name: string; category: string; skill_type: string }>;
        const rating = db
          .prepare("SELECT COALESCE(AVG(rating), 0) as avg, COUNT(*) as count FROM reviews WHERE target_type = 'user' AND target_user_id = ?")
          .get(String(u.id)) as { avg: number; count: number };
        const courseCount = (db
          .prepare("SELECT COUNT(*) as c FROM courses WHERE instructor_id = ? AND status = 'published'")
          .get(String(u.id)) as { c: number }).c;
        return {
          ...u,
          full_name: String(u.full_name || ""),
          headline: String(u.headline || ""),
          bio: String(u.bio || ""),
          teach_skills: skills.filter((s) => s.skill_type === "teach"),
          learn_skills: skills.filter((s) => s.skill_type === "learn"),
          rating_avg: Number(rating.avg || 0),
          rating_count: Number(rating.count || 0),
          course_count: courseCount,
        };
      })
      .filter((u) => {
        if (category && category !== "All") {
          const hasCat = [...u.teach_skills, ...u.learn_skills].some((s) => s.category.toLowerCase() === category.toLowerCase());
          if (!hasCat) return false;
        }
        if (q) {
          const haystack = [
            String(u.full_name),
            String(u.headline || ""),
            String(u.bio || ""),
            ...u.teach_skills.map((s) => `${s.skill_name} ${s.category}`),
            ...u.learn_skills.map((s) => `${s.skill_name} ${s.category}`),
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });

    return jsonResponse({ users: enriched });
  });

  router.get("/api/users/:id", (ctx) => {
    const profile = formatPublicUser(ctx.params.id);
    if (!profile) throw new HttpError(404, "User profile not found.");
    return jsonResponse({ user: profile });
  });

  router.put("/api/users/me", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const fullName = cleanString(body.full_name ?? body.fullName, 100);
    const headline = cleanString(body.headline, 140);
    const bio = cleanString(body.bio, 1200);
    const location = cleanString(body.location, 120);
    const avatarUrl = cleanString(body.avatar_url ?? body.avatarUrl, 400);
    const availability = cleanString(body.availability, 160);
    const expYears = clampInt(body.experience_years ?? body.experienceYears, 0, 60, 1);
    const isMentor = body.is_mentor !== undefined ? (body.is_mentor ? 1 : 0) : undefined;
    const emailNotif = body.email_notifications !== undefined ? (body.email_notifications ? 1 : 0) : undefined;

    if (fullName && fullName.length < 2) throw new HttpError(400, "Full name must be at least 2 characters.");
    if (!isSafeUrl(avatarUrl)) throw new HttpError(400, "Invalid avatar URL.");

    const db = getDb();
    const existing = db.prepare("SELECT full_name, is_mentor, email_notifications FROM users WHERE id = ?").get(me.id) as {
      full_name: string;
      is_mentor: number;
      email_notifications: number;
    };
    db.prepare(`
      UPDATE users SET
        full_name = ?, headline = ?, bio = ?, location = ?, avatar_url = ?,
        experience_years = ?, availability = ?, is_mentor = ?, email_notifications = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      fullName || existing.full_name,
      headline,
      bio,
      location,
      avatarUrl,
      expYears,
      availability || "Weekends & Evenings",
      isMentor ?? existing.is_mentor,
      emailNotif ?? existing.email_notifications,
      me.id,
    );

    return jsonResponse({ user: formatPublicUser(me.id) });
  });

  router.post("/api/users/me/skills", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const skillName = cleanString(body.skill_name ?? body.skillName, 80);
    const category = cleanString(body.category, 60) || "Programming";
    const skillType = body.skill_type === "learn" || body.skillType === "learn" ? "learn" : "teach";
    const proficiency = ["Beginner", "Intermediate", "Advanced", "Expert"].includes(String(body.proficiency))
      ? String(body.proficiency)
      : "Intermediate";
    const description = cleanString(body.description, 240);

    if (skillName.length < 2) throw new HttpError(400, "Skill name must be at least 2 characters.");

    const db = getDb();
    const dup = db
      .prepare("SELECT id FROM user_skills WHERE user_id = ? AND lower(skill_name) = lower(?) AND skill_type = ?")
      .get(me.id, skillName, skillType);
    if (dup) throw new HttpError(409, `You already listed "${skillName}" in this section.`);

    const id = `sk-${randomUUID()}`;
    db.prepare(`
      INSERT INTO user_skills (id, user_id, skill_name, category, skill_type, proficiency, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, me.id, skillName, category, skillType, proficiency, description);

    return jsonResponse({
      skill: { id, user_id: me.id, skill_name: skillName, category, skill_type: skillType, proficiency, description },
    }, 201);
  });

  router.delete("/api/users/me/skills/:id", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const res = db.prepare("DELETE FROM user_skills WHERE id = ? AND user_id = ?").run(ctx.params.id, me.id);
    if (res.changes === 0) throw new HttpError(404, "Skill not found.");
    return jsonResponse({ ok: true });
  });

  router.post("/api/users/:id/reviews", async (ctx) => {
    const me = requireAuth(ctx);
    const targetId = ctx.params.id;
    if (targetId === me.id) throw new HttpError(400, "You cannot review your own profile.");
    const body = await ctx.json();
    const rating = clampInt(body.rating, 1, 5, 5);
    const comment = cleanString(body.comment, 800);
    if (!comment) throw new HttpError(400, "Please share a short review comment.");

    const db = getDb();
    const target = db.prepare("SELECT id FROM users WHERE id = ?").get(targetId);
    if (!target) throw new HttpError(404, "User not found.");

    const id = `rv-${randomUUID()}`;
    db.prepare(`
      INSERT INTO reviews (id, reviewer_id, target_type, target_user_id, rating, comment)
      VALUES (?, ?, 'user', ?, ?, ?)
    `).run(id, me.id, targetId, rating, comment);

    return jsonResponse({ id, rating, comment }, 201);
  });
}
