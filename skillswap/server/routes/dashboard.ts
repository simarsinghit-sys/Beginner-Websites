import { getDb } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { jsonResponse, Router } from "../utils/http.ts";

export function registerDashboardRoutes(router: Router): void {
  router.get("/api/dashboard", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();

    const profile = db
      .prepare("SELECT id, full_name, headline, bio, location, avatar_url, availability, is_mentor FROM users WHERE id = ?")
      .get(me.id) as Record<string, unknown>;

    const skills = db
      .prepare("SELECT id, skill_name, category, skill_type FROM user_skills WHERE user_id = ?")
      .all(me.id) as Array<{ skill_name: string; category: string; skill_type: string }>;
    const teachSkills = skills.filter((s) => s.skill_type === "teach");
    const learnSkills = skills.filter((s) => s.skill_type === "learn");

    // Profile completion calculation
    const checks = [
      Boolean(profile.full_name),
      Boolean(profile.headline),
      Boolean(profile.bio),
      Boolean(profile.location),
      teachSkills.length > 0,
      learnSkills.length > 0,
    ];
    const profileCompletion = Math.round((checks.filter(Boolean).length / checks.length) * 100);

    const myLearning = db
      .prepare(`
        SELECT c.id, c.title, c.slug, c.category, c.difficulty, c.thumbnail_url, c.duration_hours,
               u.full_name as instructor_name, e.progress_percent, e.access_type, e.last_accessed_at
        FROM enrolments e
        JOIN courses c ON c.id = e.course_id
        JOIN users u ON u.id = c.instructor_id
        WHERE e.user_id = ?
        ORDER BY e.last_accessed_at DESC
      `)
      .all(me.id) as Array<Record<string, unknown>>;

    const coursesITeach = db
      .prepare("SELECT id, title, slug, category, status, enrolment_count, rating_avg, thumbnail_url FROM courses WHERE instructor_id = ? ORDER BY updated_at DESC")
      .all(me.id);

    const activeExchanges = db
      .prepare(`
        SELECT e.id, e.offered_skill, e.requested_skill, e.status, e.requester_id, e.recipient_id, e.updated_at,
               CASE WHEN e.requester_id = ? THEN r2.full_name ELSE r1.full_name END as partner_name,
               CASE WHEN e.requester_id = ? THEN r2.id ELSE r1.id END as partner_id
        FROM skill_exchange_requests e
        JOIN users r1 ON r1.id = e.requester_id
        JOIN users r2 ON r2.id = e.recipient_id
        WHERE (e.requester_id = ? OR e.recipient_id = ?) AND e.status IN ('pending', 'accepted', 'in_progress')
        ORDER BY e.updated_at DESC LIMIT 8
      `)
      .all(me.id, me.id, me.id, me.id);

    const upcomingSessions = db
      .prepare(`
        SELECT s.*,
               CASE WHEN s.mentor_id = ? THEN l.full_name ELSE m.full_name END as partner_name,
               CASE WHEN s.mentor_id = ? THEN 'mentor' ELSE 'learner' END as role_in_session
        FROM doubt_sessions s
        JOIN users l ON l.id = s.learner_id
        JOIN users m ON m.id = s.mentor_id
        WHERE (s.learner_id = ? OR s.mentor_id = ?) AND s.status IN ('requested', 'confirmed')
        ORDER BY s.scheduled_date ASC, s.scheduled_time ASC LIMIT 6
      `)
      .all(me.id, me.id, me.id, me.id);

    const roadmapRows = db
      .prepare(`
        SELECT rp.roadmap_id, r.title, r.slug, r.category, r.stages_json, rp.completed_topic_ids, rp.updated_at
        FROM roadmap_progress rp JOIN roadmaps r ON r.id = rp.roadmap_id
        WHERE rp.user_id = ?
        ORDER BY rp.updated_at DESC
      `)
      .all(me.id) as Array<Record<string, unknown>>;

    const roadmapsProgress = roadmapRows.map((rm) => {
      const stages = JSON.parse(String(rm.stages_json || "[]")) as Array<{ topics: Array<{ id: string }> }>;
      const total = stages.reduce((acc, s) => acc + s.topics.length, 0) || 1;
      const done = (JSON.parse(String(rm.completed_topic_ids || "[]")) as string[]).length;
      return {
        roadmap_id: rm.roadmap_id,
        title: rm.title,
        slug: rm.slug,
        category: rm.category,
        completed_count: done,
        total_count: total,
        progress_percent: Math.round((done / total) * 100),
      };
    });

    // Recommended courses matched to user's learn categories excluding already enrolled/authored
    const enrolledIds = new Set(myLearning.map((c) => String(c.id)));
    const learnCats = new Set(learnSkills.map((s) => s.category.toLowerCase()));
    const allPublished = db
      .prepare(`
        SELECT c.id, c.title, c.slug, c.short_description, c.thumbnail_url, c.category, c.difficulty, c.duration_hours, c.rating_avg, c.enrolment_count, u.full_name as instructor_name
        FROM courses c JOIN users u ON u.id = c.instructor_id
        WHERE c.status = 'published' AND c.instructor_id != ?
        ORDER BY c.rating_avg DESC, c.enrolment_count DESC
      `)
      .all(me.id) as Array<Record<string, unknown>>;

    const recommended = allPublished
      .filter((c) => !enrolledIds.has(String(c.id)))
      .sort((a, b) => {
        const ma = learnCats.has(String(a.category).toLowerCase()) ? 1 : 0;
        const mb = learnCats.has(String(b.category).toLowerCase()) ? 1 : 0;
        return mb - ma;
      })
      .slice(0, 4);

    const notifications = db
      .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8")
      .all(me.id);

    const avgCourseProgress = myLearning.length
      ? Math.round(myLearning.reduce((s, c) => s + Number(c.progress_percent || 0), 0) / myLearning.length)
      : 0;

    return jsonResponse({
      profile: { ...profile, teach_skills: teachSkills, learn_skills: learnSkills },
      profile_completion: profileCompletion,
      stats: {
        learning_count: myLearning.length,
        teaching_count: coursesITeach.length,
        active_exchanges_count: activeExchanges.length,
        upcoming_sessions_count: upcomingSessions.length,
        avg_progress: avgCourseProgress,
      },
      my_learning: myLearning,
      courses_i_teach: coursesITeach,
      active_exchanges: activeExchanges,
      upcoming_sessions: upcomingSessions,
      roadmaps_progress: roadmapsProgress,
      recommended_courses: recommended,
      notifications,
    });
  });

  // Public community summary stats for landing page
  router.get("/api/stats", () => {
    const db = getDb();
    return jsonResponse({
      members: (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c,
      courses: (db.prepare("SELECT COUNT(*) as c FROM courses WHERE status = 'published'").get() as { c: number }).c,
      exchanges: (db.prepare("SELECT COUNT(*) as c FROM skill_exchange_requests").get() as { c: number }).c,
      roadmaps: (db.prepare("SELECT COUNT(*) as c FROM roadmaps").get() as { c: number }).c,
      sessions: (db.prepare("SELECT COUNT(*) as c FROM doubt_sessions").get() as { c: number }).c,
    });
  });
}
