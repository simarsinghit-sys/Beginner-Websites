import { randomUUID } from "node:crypto";
import { getDb } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";
import { cleanOptionalString, cleanString } from "../utils/validation.ts";

const VALID_STATUSES = new Set(["pending", "accepted", "in_progress", "completed", "rejected", "cancelled"]);

function skillsMatch(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (!x || !y) return false;
  return x === y || x.includes(y) || y.includes(x);
}

export function registerExchangeRoutes(router: Router): void {
  // Smart peer-to-peer matching engine
  router.get("/api/exchanges/matches", (ctx) => {
    const db = getDb();
    const myId = ctx.user?.id;

    const allUsers = db
      .prepare("SELECT id, full_name, headline, bio, location, avatar_url, availability, experience_years FROM users")
      .all() as Array<Record<string, unknown>>;

    const skillRows = db
      .prepare("SELECT user_id, skill_name, category, skill_type, proficiency FROM user_skills")
      .all() as Array<{ user_id: string; skill_name: string; category: string; skill_type: string; proficiency: string }>;

    const byUser = new Map<string, { teach: typeof skillRows; learn: typeof skillRows }>();
    for (const u of allUsers) byUser.set(String(u.id), { teach: [], learn: [] });
    for (const s of skillRows) {
      const bucket = byUser.get(s.user_id);
      if (!bucket) continue;
      if (s.skill_type === "teach") bucket.teach.push(s);
      else bucket.learn.push(s);
    }

    const matches: Array<Record<string, unknown>> = [];

    if (myId && byUser.has(myId)) {
      const mine = byUser.get(myId)!;
      for (const other of allUsers) {
        const oid = String(other.id);
        if (oid === myId) continue;
        const theirs = byUser.get(oid)!;
        const theyCanTeachMe = theirs.teach.filter((t) => mine.learn.some((l) => skillsMatch(t.skill_name, l.skill_name)));
        const iCanTeachThem = mine.teach.filter((t) => theirs.learn.some((l) => skillsMatch(t.skill_name, l.skill_name)));

        let score = 0;
        if (theyCanTeachMe.length && iCanTeachThem.length) {
          score = Math.min(99, 86 + theyCanTeachMe.length * 4 + iCanTeachThem.length * 4);
        } else if (theyCanTeachMe.length || iCanTeachThem.length) {
          score = Math.min(82, 62 + (theyCanTeachMe.length + iCanTeachThem.length) * 6);
        } else {
          // Category affinity fallback
          const sharedCat = theirs.teach.some((t) => mine.learn.some((l) => t.category === l.category));
          if (sharedCat) score = 52;
        }

        if (score > 0) {
          matches.push({
            user: other,
            teach_skills: theirs.teach,
            learn_skills: theirs.learn,
            they_teach_me: theyCanTeachMe.map((s) => s.skill_name),
            i_teach_them: iCanTeachThem.map((s) => s.skill_name),
            is_mutual: theyCanTeachMe.length > 0 && iCanTeachThem.length > 0,
            match_score: score,
          });
          // Keep exchange_matches table in sync for mutual matches
          if (theyCanTeachMe.length > 0 && iCanTeachThem.length > 0) {
            const [aId, bId] = myId < oid ? [myId, oid] : [oid, myId];
            const skillA = myId < oid ? iCanTeachThem[0].skill_name : theyCanTeachMe[0].skill_name;
            const skillB = myId < oid ? theyCanTeachMe[0].skill_name : iCanTeachThem[0].skill_name;
            db.prepare(`
              INSERT OR IGNORE INTO exchange_matches (id, user_a_id, user_b_id, skill_a_teaches, skill_b_teaches, match_score, status)
              VALUES (?, ?, ?, ?, ?, ?, 'suggested')
            `).run(`mt-${randomUUID()}`, aId, bId, skillA, skillB, score);
          }
        }
      }
    } else {
      // Showcase mutual pairs across the community for signed-out visitors
      for (let i = 0; i < allUsers.length; i++) {
        for (let j = i + 1; j < allUsers.length; j++) {
          const uA = allUsers[i];
          const uB = allUsers[j];
          const sA = byUser.get(String(uA.id))!;
          const sB = byUser.get(String(uB.id))!;
          const aToB = sA.teach.filter((t) => sB.learn.some((l) => skillsMatch(t.skill_name, l.skill_name)));
          const bToA = sB.teach.filter((t) => sA.learn.some((l) => skillsMatch(t.skill_name, l.skill_name)));
          if (aToB.length && bToA.length) {
            matches.push({
              user_a: uA,
              user_b: uB,
              skill_a_teaches: aToB[0].skill_name,
              skill_b_teaches: bToA[0].skill_name,
              is_mutual: true,
              match_score: Math.min(98, 88 + (aToB.length + bToA.length) * 2),
            });
          }
        }
      }
    }

    matches.sort((a, b) => Number(b.match_score) - Number(a.match_score));
    return jsonResponse({ matches });
  });

  router.get("/api/exchanges", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const rows = db
      .prepare(`
        SELECT e.*,
               req.full_name as requester_name, req.headline as requester_headline, req.avatar_url as requester_avatar,
               rec.full_name as recipient_name, rec.headline as recipient_headline, rec.avatar_url as recipient_avatar,
               c.title as course_title, c.slug as course_slug
        FROM skill_exchange_requests e
        JOIN users req ON req.id = e.requester_id
        JOIN users rec ON rec.id = e.recipient_id
        LEFT JOIN courses c ON c.id = e.course_id
        WHERE e.requester_id = ? OR e.recipient_id = ?
        ORDER BY e.updated_at DESC
      `)
      .all(me.id, me.id) as Array<Record<string, unknown>>;

    return jsonResponse({
      exchanges: rows.map((r) => ({
        ...r,
        direction: r.requester_id === me.id ? "outgoing" : "incoming",
      })),
    });
  });

  router.post("/api/exchanges", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const recipientId = cleanString(body.recipient_id ?? body.recipientId, 80);
    const offeredSkill = cleanString(body.offered_skill ?? body.offeredSkill, 100);
    const requestedSkill = cleanString(body.requested_skill ?? body.requestedSkill, 100);
    const courseId = cleanOptionalString(body.course_id ?? body.courseId, 80);
    const message = cleanString(body.message, 1000);

    if (!recipientId || recipientId === me.id) throw new HttpError(400, "Please choose another community member to exchange with.");
    if (!offeredSkill || !requestedSkill) throw new HttpError(400, "Please specify both the skill you offer and the skill you want to learn.");

    const db = getDb();
    const recipient = db.prepare("SELECT id, full_name FROM users WHERE id = ?").get(recipientId) as { id: string; full_name: string } | undefined;
    if (!recipient) throw new HttpError(404, "Selected user does not exist.");

    if (courseId) {
      const course = db.prepare("SELECT id FROM courses WHERE id = ?").get(courseId);
      if (!course) throw new HttpError(404, "Referenced course not found.");
    }

    const dup = db
      .prepare(`
        SELECT id FROM skill_exchange_requests
        WHERE requester_id = ? AND recipient_id = ? AND lower(offered_skill) = lower(?) AND lower(requested_skill) = lower(?)
          AND status IN ('pending', 'accepted', 'in_progress')
      `)
      .get(me.id, recipientId, offeredSkill, requestedSkill);
    if (dup) throw new HttpError(409, "You already have an active exchange request for these skills.");

    const id = `ex-${randomUUID()}`;
    db.prepare(`
      INSERT INTO skill_exchange_requests (id, requester_id, recipient_id, offered_skill, requested_skill, course_id, message, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
    `).run(id, me.id, recipientId, offeredSkill, requestedSkill, courseId, message);

    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, body, link_path)
      VALUES (?, ?, 'exchange', 'New Skill Exchange Request', ?, '/marketplace')
    `).run(`n-${randomUUID()}`, recipientId, `${me.full_name} offered ${offeredSkill} in exchange for ${requestedSkill}.`);

    const created = db.prepare("SELECT * FROM skill_exchange_requests WHERE id = ?").get(id);
    return jsonResponse({ exchange: created }, 201);
  });

  router.patch("/api/exchanges/:id", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const nextStatus = cleanString(body.status, 30).toLowerCase();
    if (!VALID_STATUSES.has(nextStatus)) throw new HttpError(400, "Invalid exchange status.");

    const db = getDb();
    const ex = db.prepare("SELECT * FROM skill_exchange_requests WHERE id = ?").get(ctx.params.id) as Record<string, unknown> | undefined;
    if (!ex) throw new HttpError(404, "Exchange request not found.");

    const isRequester = ex.requester_id === me.id;
    const isRecipient = ex.recipient_id === me.id;
    if (!isRequester && !isRecipient) throw new HttpError(403, "Not authorized to update this exchange.");

    const current = String(ex.status);
    // Enforce clean workflow rules
    if ((nextStatus === "accepted" || nextStatus === "rejected") && !isRecipient) {
      throw new HttpError(403, "Only the recipient can accept or reject a request.");
    }
    if (nextStatus === "cancelled" && !isRequester && !["pending", "accepted"].includes(current)) {
      throw new HttpError(400, "Only pending or accepted exchanges can be cancelled.");
    }
    if (["accepted", "rejected"].includes(nextStatus) && current !== "pending") {
      throw new HttpError(400, "Only pending requests can be accepted or rejected.");
    }
    if (nextStatus === "in_progress" && current !== "accepted") {
      throw new HttpError(400, "Exchange must be accepted before moving to In Progress.");
    }
    if (nextStatus === "completed" && !["accepted", "in_progress"].includes(current)) {
      throw new HttpError(400, "Only active exchanges can be marked completed.");
    }

    db.prepare("UPDATE skill_exchange_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(nextStatus, ctx.params.id);

    // If accepted and linked to a course, automatically grant the requester access via enrolment!
    if (nextStatus === "accepted" && ex.course_id) {
      const existingEnrol = db
        .prepare("SELECT id FROM enrolments WHERE user_id = ? AND course_id = ?")
        .get(String(ex.requester_id), String(ex.course_id));
      if (!existingEnrol) {
        db.prepare(`
          INSERT INTO enrolments (id, user_id, course_id, progress_percent, completed_lesson_ids, access_type)
          VALUES (?, ?, ?, 0, '[]', 'exchange')
        `).run(`enr-${randomUUID()}`, String(ex.requester_id), String(ex.course_id));
        db.prepare("UPDATE courses SET enrolment_count = enrolment_count + 1 WHERE id = ?").run(String(ex.course_id));
      }
    }

    // Update exchange_matches record if any
    if (nextStatus === "accepted" || nextStatus === "in_progress") {
      db.prepare("UPDATE exchange_matches SET status = 'connected', exchange_request_id = ? WHERE (user_a_id = ? AND user_b_id = ?) OR (user_a_id = ? AND user_b_id = ?)")
        .run(ctx.params.id, String(ex.requester_id), String(ex.recipient_id), String(ex.recipient_id), String(ex.requester_id));
    } else if (nextStatus === "completed") {
      db.prepare("UPDATE exchange_matches SET status = 'completed' WHERE exchange_request_id = ?").run(ctx.params.id);
    }

    const otherUserId = isRequester ? String(ex.recipient_id) : String(ex.requester_id);
    const labelMap: Record<string, string> = {
      accepted: "accepted your skill exchange request",
      rejected: "declined your skill exchange request",
      in_progress: "moved your skill exchange to In Progress",
      completed: "marked your skill exchange as Completed",
      cancelled: "cancelled the skill exchange request",
    };
    if (labelMap[nextStatus]) {
      db.prepare(`
        INSERT INTO notifications (id, user_id, type, title, body, link_path)
        VALUES (?, ?, 'exchange', 'Exchange Status Updated', ?, '/marketplace')
      `).run(`n-${randomUUID()}`, otherUserId, `${me.full_name} ${labelMap[nextStatus]} (${ex.offered_skill} ⇄ ${ex.requested_skill}).`);
    }

    const updated = db.prepare("SELECT * FROM skill_exchange_requests WHERE id = ?").get(ctx.params.id);
    return jsonResponse({ exchange: updated });
  });
}
