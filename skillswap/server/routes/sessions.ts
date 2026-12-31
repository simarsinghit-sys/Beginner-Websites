import { randomUUID } from "node:crypto";
import { getDb } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";
import { clampInt, cleanString } from "../utils/validation.ts";

const VALID_STATUSES = new Set(["requested", "confirmed", "completed", "cancelled"]);

export function registerSessionRoutes(router: Router): void {
  router.get("/api/sessions", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const rows = db
      .prepare(`
        SELECT s.*,
               l.full_name as learner_name, l.avatar_url as learner_avatar, l.headline as learner_headline,
               m.full_name as mentor_name, m.avatar_url as mentor_avatar, m.headline as mentor_headline
        FROM doubt_sessions s
        JOIN users l ON l.id = s.learner_id
        JOIN users m ON m.id = s.mentor_id
        WHERE s.learner_id = ? OR s.mentor_id = ?
        ORDER BY s.scheduled_date ASC, s.scheduled_time ASC
      `)
      .all(me.id, me.id) as Array<Record<string, unknown>>;

    return jsonResponse({
      sessions: rows.map((r) => ({
        ...r,
        role_in_session: r.mentor_id === me.id ? "mentor" : "learner",
      })),
    });
  });

  router.post("/api/sessions", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const mentorId = cleanString(body.mentor_id ?? body.mentorId, 80);
    const topic = cleanString(body.topic, 140);
    const category = cleanString(body.skill_category ?? body.category, 60) || "General";
    const description = cleanString(body.description, 1000);
    const scheduledDate = cleanString(body.scheduled_date ?? body.date, 20);
    const scheduledTime = cleanString(body.scheduled_time ?? body.time, 20);
    const durationMinutes = clampInt(body.duration_minutes ?? body.duration, 15, 120, 30);

    if (!mentorId || mentorId === me.id) throw new HttpError(400, "Please choose a different mentor for your session.");
    if (topic.length < 3) throw new HttpError(400, "Please enter a session topic.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) throw new HttpError(400, "Please select a valid date.");
    if (!/^\d{2}:\d{2}$/.test(scheduledTime)) throw new HttpError(400, "Please select a valid time.");

    const db = getDb();
    const mentor = db.prepare("SELECT id, full_name FROM users WHERE id = ?").get(mentorId) as { id: string; full_name: string } | undefined;
    if (!mentor) throw new HttpError(404, "Mentor not found.");

    const id = `dsess-${randomUUID()}`;
    db.prepare(`
      INSERT INTO doubt_sessions (id, learner_id, mentor_id, topic, skill_category, description, scheduled_date, scheduled_time, duration_minutes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'requested')
    `).run(id, me.id, mentorId, topic, category, description, scheduledDate, scheduledTime, durationMinutes);

    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, body, link_path)
      VALUES (?, ?, 'session', 'New 1:1 Doubt Session Request', ?, '/sessions')
    `).run(`n-${randomUUID()}`, mentorId, `${me.full_name} requested "${topic}" on ${scheduledDate} at ${scheduledTime}.`);

    const created = db.prepare("SELECT * FROM doubt_sessions WHERE id = ?").get(id);
    return jsonResponse({ session: created }, 201);
  });

  router.patch("/api/sessions/:id", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const nextStatus = cleanString(body.status, 30).toLowerCase();
    const notes = body.notes !== undefined ? cleanString(body.notes, 800) : undefined;
    if (!VALID_STATUSES.has(nextStatus)) throw new HttpError(400, "Invalid session status.");

    const db = getDb();
    const s = db.prepare("SELECT * FROM doubt_sessions WHERE id = ?").get(ctx.params.id) as Record<string, unknown> | undefined;
    if (!s) throw new HttpError(404, "Doubt session not found.");
    const isMentor = s.mentor_id === me.id;
    const isLearner = s.learner_id === me.id;
    if (!isMentor && !isLearner) throw new HttpError(403, "Forbidden.");

    if (nextStatus === "confirmed" && !isMentor) {
      throw new HttpError(403, "Only the mentor can confirm a session request.");
    }

    const meetingLink = nextStatus === "confirmed" && !s.meeting_link
      ? `https://meet.skillswap.org/room/${ctx.params.id.slice(0, 14)}`
      : String(s.meeting_link || "");

    db.prepare("UPDATE doubt_sessions SET status = ?, meeting_link = ?, notes = COALESCE(?, notes), updated_at = datetime('now') WHERE id = ?")
      .run(nextStatus, meetingLink, notes ?? null, ctx.params.id);

    const otherId = isMentor ? String(s.learner_id) : String(s.mentor_id);
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, body, link_path)
      VALUES (?, ?, 'session', 'Session Status Updated', ?, '/sessions')
    `).run(`n-${randomUUID()}`, otherId, `${me.full_name} marked "${s.topic}" as ${nextStatus}.`);

    const updated = db.prepare("SELECT * FROM doubt_sessions WHERE id = ?").get(ctx.params.id);
    return jsonResponse({ session: updated });
  });
}
