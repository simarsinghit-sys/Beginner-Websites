import { randomUUID } from "node:crypto";
import { getDb } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";
import { cleanString } from "../utils/validation.ts";

interface RoadmapStage {
  id: string;
  title: string;
  topics: Array<{ id: string; title: string; summary: string; courseKeyword: string }>;
}

function hydrateRoadmap(row: Record<string, unknown>, userId?: string) {
  const db = getDb();
  const stages = JSON.parse(String(row.stages_json || "[]")) as RoadmapStage[];
  const totalTopics = stages.reduce((sum, st) => sum + st.topics.length, 0);

  let started = false;
  let completedTopicIds: string[] = [];
  if (userId) {
    const p = db
      .prepare("SELECT completed_topic_ids FROM roadmap_progress WHERE user_id = ? AND roadmap_id = ?")
      .get(userId, String(row.id)) as { completed_topic_ids: string } | undefined;
    if (p) {
      started = true;
      completedTopicIds = JSON.parse(p.completed_topic_ids || "[]");
    }
  }

  const courses = db
    .prepare("SELECT id, title, slug, category, difficulty, duration_hours, thumbnail_url, rating_avg FROM courses WHERE status = 'published'")
    .all() as Array<Record<string, unknown>>;

  const stagesWithCourses = stages.map((st) => ({
    ...st,
    topics: st.topics.map((t) => {
      const kw = t.courseKeyword.toLowerCase();
      const matched = courses.filter(
        (c) => String(c.title).toLowerCase().includes(kw) || String(c.category).toLowerCase().includes(kw),
      ).slice(0, 2);
      return {
        ...t,
        completed: completedTopicIds.includes(t.id),
        recommended_courses: matched,
      };
    }),
  }));

  const validDone = completedTopicIds.filter((id) =>
    stages.some((st) => st.topics.some((t) => t.id === id)),
  );

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    description: row.description,
    difficulty: row.difficulty,
    estimated_hours: row.estimated_hours,
    icon_name: row.icon_name,
    stage_count: stages.length,
    total_topics: totalTopics,
    started,
    completed_topic_ids: validDone,
    progress_percent: totalTopics ? Math.round((validDone.length / totalTopics) * 100) : 0,
    stages: stagesWithCourses,
  };
}

export function registerRoadmapRoutes(router: Router): void {
  router.get("/api/roadmaps", (ctx) => {
    const db = getDb();
    const rows = db.prepare("SELECT * FROM roadmaps ORDER BY created_at ASC").all() as Array<Record<string, unknown>>;
    return jsonResponse({ roadmaps: rows.map((r) => hydrateRoadmap(r, ctx.user?.id)) });
  });

  router.get("/api/roadmaps/:idOrSlug", (ctx) => {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM roadmaps WHERE id = ? OR slug = ?")
      .get(ctx.params.idOrSlug, ctx.params.idOrSlug) as Record<string, unknown> | undefined;
    if (!row) throw new HttpError(404, "Roadmap not found.");
    return jsonResponse({ roadmap: hydrateRoadmap(row, ctx.user?.id) });
  });

  router.post("/api/roadmaps/:id/start", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const rm = db.prepare("SELECT * FROM roadmaps WHERE id = ? OR slug = ?").get(ctx.params.id, ctx.params.id) as Record<string, unknown> | undefined;
    if (!rm) throw new HttpError(404, "Roadmap not found.");

    db.prepare(`
      INSERT OR IGNORE INTO roadmap_progress (id, user_id, roadmap_id, completed_topic_ids)
      VALUES (?, ?, ?, '[]')
    `).run(`rp-${randomUUID()}`, me.id, String(rm.id));

    return jsonResponse({ roadmap: hydrateRoadmap(rm, me.id) });
  });

  router.post("/api/roadmaps/:id/topics", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const topicId = cleanString(body.topicId, 80);
    const completed = Boolean(body.completed);
    if (!topicId) throw new HttpError(400, "Topic ID is required.");

    const db = getDb();
    const rm = db.prepare("SELECT * FROM roadmaps WHERE id = ? OR slug = ?").get(ctx.params.id, ctx.params.id) as Record<string, unknown> | undefined;
    if (!rm) throw new HttpError(404, "Roadmap not found.");

    const stages = JSON.parse(String(rm.stages_json || "[]")) as RoadmapStage[];
    const exists = stages.some((st) => st.topics.some((t) => t.id === topicId));
    if (!exists) throw new HttpError(400, "Invalid topic ID for this roadmap.");

    let row = db
      .prepare("SELECT id, completed_topic_ids FROM roadmap_progress WHERE user_id = ? AND roadmap_id = ?")
      .get(me.id, String(rm.id)) as { id: string; completed_topic_ids: string } | undefined;

    if (!row) {
      const id = `rp-${randomUUID()}`;
      db.prepare("INSERT INTO roadmap_progress (id, user_id, roadmap_id, completed_topic_ids) VALUES (?, ?, ?, '[]')").run(id, me.id, String(rm.id));
      row = { id, completed_topic_ids: "[]" };
    }

    const set = new Set<string>(JSON.parse(row.completed_topic_ids || "[]"));
    if (completed) set.add(topicId);
    else set.delete(topicId);

    db.prepare("UPDATE roadmap_progress SET completed_topic_ids = ?, updated_at = datetime('now') WHERE id = ?")
      .run(JSON.stringify(Array.from(set)), row.id);

    return jsonResponse({ roadmap: hydrateRoadmap(rm, me.id) });
  });
}
