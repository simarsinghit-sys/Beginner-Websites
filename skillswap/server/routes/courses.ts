import { randomUUID } from "node:crypto";
import { getDb, withTransaction } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";
import { clampInt, clampNumber, cleanString, isSafeUrl, slugify } from "../utils/validation.ts";

function hydrateCourse(row: Record<string, unknown>, currentUserId?: string) {
  const db = getDb();
  const courseId = String(row.id);
  const modules = db
    .prepare("SELECT id, title, description, sort_order FROM course_modules WHERE course_id = ? ORDER BY sort_order ASC")
    .all(courseId) as Array<Record<string, unknown>>;

  const enrichedModules = modules.map((m) => {
    const lessons = db
      .prepare("SELECT id, title, lesson_type, content_url, resource_name, summary, duration_minutes, sort_order FROM lessons WHERE module_id = ? ORDER BY sort_order ASC")
      .all(String(m.id));
    return { ...m, lessons };
  });

  const reviews = db
    .prepare(`
      SELECT r.id, r.rating, r.comment, r.created_at, u.id as reviewer_id, u.full_name as reviewer_name, u.avatar_url as reviewer_avatar
      FROM reviews r JOIN users u ON u.id = r.reviewer_id
      WHERE r.target_type = 'course' AND r.course_id = ?
      ORDER BY r.created_at DESC
    `)
    .all(courseId);

  const instructor = db
    .prepare("SELECT id, full_name, headline, bio, avatar_url, location, experience_years FROM users WHERE id = ?")
    .get(String(row.instructor_id)) as Record<string, unknown> | undefined;

  const instructorTeachSkills = db
    .prepare("SELECT skill_name, category FROM user_skills WHERE user_id = ? AND skill_type = 'teach'")
    .all(String(row.instructor_id));

  let enrolment = null;
  if (currentUserId) {
    const e = db
      .prepare("SELECT id, progress_percent, completed_lesson_ids, access_type, enrolled_at FROM enrolments WHERE user_id = ? AND course_id = ?")
      .get(currentUserId, courseId) as Record<string, unknown> | undefined;
    if (e) {
      enrolment = {
        ...e,
        completed_lesson_ids: JSON.parse(String(e.completed_lesson_ids || "[]")),
      };
    }
  }

  return {
    ...row,
    learning_objectives: JSON.parse(String(row.learning_objectives || "[]")),
    is_exchangeable: Boolean(row.is_exchangeable),
    instructor: instructor ? { ...instructor, teach_skills: instructorTeachSkills } : null,
    modules: enrichedModules,
    reviews,
    enrolment,
  };
}

function saveModules(courseId: string, rawModules: unknown): void {
  if (!Array.isArray(rawModules)) return;
  const db = getDb();
  db.prepare("DELETE FROM course_modules WHERE course_id = ?").run(courseId);
  const insMod = db.prepare(
    "INSERT INTO course_modules (id, course_id, title, description, sort_order) VALUES (?, ?, ?, ?, ?)",
  );
  const insLes = db.prepare(
    "INSERT INTO lessons (id, module_id, title, lesson_type, content_url, resource_name, summary, duration_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  rawModules.slice(0, 20).forEach((mObj, mi) => {
    const m = mObj as Record<string, unknown>;
    const title = cleanString(m.title, 120);
    if (!title) return;
    const mid = `m-${randomUUID()}`;
    insMod.run(mid, courseId, title, cleanString(m.description, 300), mi);
    const lessons = Array.isArray(m.lessons) ? m.lessons : [];
    lessons.slice(0, 40).forEach((lObj, li) => {
      const l = lObj as Record<string, unknown>;
      const lTitle = cleanString(l.title, 120);
      if (!lTitle) return;
      const lType = ["video", "pdf", "article", "quiz"].includes(String(l.lesson_type || l.type))
        ? String(l.lesson_type || l.type)
        : "video";
      const contentUrl = cleanString(l.content_url || l.url, 500);
      insLes.run(
        `l-${randomUUID()}`,
        mid,
        lTitle,
        lType,
        isSafeUrl(contentUrl) ? contentUrl : "",
        cleanString(l.resource_name || l.resourceName, 120),
        cleanString(l.summary, 400),
        clampInt(l.duration_minutes ?? l.durationMinutes, 1, 600, 15),
        li,
      );
    });
  });
}

export function registerCourseRoutes(router: Router): void {
  router.get("/api/courses", (ctx) => {
    const q = (ctx.url.searchParams.get("q") || "").trim().toLowerCase();
    const category = (ctx.url.searchParams.get("category") || "").trim();
    const difficulty = (ctx.url.searchParams.get("difficulty") || "").trim();
    const duration = (ctx.url.searchParams.get("duration") || "").trim();
    const minRating = Number(ctx.url.searchParams.get("minRating") || "0");
    const sort = ctx.url.searchParams.get("sort") || "popular";
    const featured = ctx.url.searchParams.get("featured") === "true";

    const db = getDb();
    let sql = `
      SELECT c.*, u.full_name as instructor_name, u.headline as instructor_headline, u.avatar_url as instructor_avatar
      FROM courses c JOIN users u ON u.id = c.instructor_id
      WHERE c.status = 'published'
    `;
    const params: (string | number)[] = [];
    if (category && category !== "All") {
      sql += " AND lower(c.category) = lower(?)";
      params.push(category);
    }
    if (difficulty && difficulty !== "All") {
      sql += " AND lower(c.difficulty) = lower(?)";
      params.push(difficulty);
    }
    if (duration === "short") {
      sql += " AND c.duration_hours <= 4";
    } else if (duration === "medium") {
      sql += " AND c.duration_hours > 4 AND c.duration_hours <= 8";
    } else if (duration === "long") {
      sql += " AND c.duration_hours > 8";
    }
    if (Number.isFinite(minRating) && minRating > 0) {
      sql += " AND c.rating_avg >= ?";
      params.push(minRating);
    }
    if (q) {
      sql += " AND (lower(c.title) LIKE ? OR lower(c.short_description) LIKE ? OR lower(c.category) LIKE ? OR lower(u.full_name) LIKE ?)";
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    if (sort === "newest") {
      sql += " ORDER BY c.created_at DESC";
    } else if (sort === "rating") {
      sql += " ORDER BY c.rating_avg DESC, c.rating_count DESC";
    } else {
      sql += " ORDER BY c.enrolment_count DESC, c.rating_avg DESC";
    }
    if (featured) sql += " LIMIT 6";

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const courses = rows.map((r) => ({
      ...r,
      learning_objectives: JSON.parse(String(r.learning_objectives || "[]")),
      is_exchangeable: Boolean(r.is_exchangeable),
    }));
    return jsonResponse({ courses });
  });

  router.get("/api/courses/mine", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const teaching = db
      .prepare("SELECT * FROM courses WHERE instructor_id = ? ORDER BY updated_at DESC")
      .all(me.id) as Array<Record<string, unknown>>;
    const learning = db
      .prepare(`
        SELECT c.*, u.full_name as instructor_name, e.progress_percent, e.completed_lesson_ids, e.access_type, e.enrolled_at
        FROM enrolments e
        JOIN courses c ON c.id = e.course_id
        JOIN users u ON u.id = c.instructor_id
        WHERE e.user_id = ?
        ORDER BY e.last_accessed_at DESC
      `)
      .all(me.id) as Array<Record<string, unknown>>;

    return jsonResponse({
      teaching: teaching.map((c) => ({
        ...c,
        learning_objectives: JSON.parse(String(c.learning_objectives || "[]")),
        is_exchangeable: Boolean(c.is_exchangeable),
      })),
      learning: learning.map((c) => ({
        ...c,
        learning_objectives: JSON.parse(String(c.learning_objectives || "[]")),
        completed_lesson_ids: JSON.parse(String(c.completed_lesson_ids || "[]")),
        is_exchangeable: Boolean(c.is_exchangeable),
      })),
    });
  });

  router.get("/api/courses/:idOrSlug", (ctx) => {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM courses WHERE id = ? OR slug = ?")
      .get(ctx.params.idOrSlug, ctx.params.idOrSlug) as Record<string, unknown> | undefined;
    if (!row) throw new HttpError(404, "Course not found.");
    if (row.status === "draft" && row.instructor_id !== ctx.user?.id) {
      throw new HttpError(403, "This course is still a draft.");
    }
    return jsonResponse({ course: hydrateCourse(row, ctx.user?.id) });
  });

  router.post("/api/courses", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const title = cleanString(body.title, 140);
    const shortDescription = cleanString(body.short_description ?? body.shortDescription, 240);
    const description = cleanString(body.description, 4000);
    const category = cleanString(body.category, 60) || "Web Development";
    const difficulty = ["Beginner", "Intermediate", "Advanced"].includes(String(body.difficulty))
      ? String(body.difficulty)
      : "Beginner";
    const durationHours = clampNumber(body.duration_hours ?? body.durationHours, 0.5, 200, 4);
    const prerequisites = cleanString(body.prerequisites, 600);
    const thumbnailUrl = cleanString(body.thumbnail_url ?? body.thumbnailUrl, 400);
    const status = body.status === "published" ? "published" : "draft";
    const isExchangeable = body.is_exchangeable !== false;
    const rawObjectives: unknown[] = Array.isArray(body.learning_objectives ?? body.learningObjectives)
      ? (body.learning_objectives ?? body.learningObjectives) as unknown[]
      : [];
    const objectives = rawObjectives.map((o: unknown) => cleanString(o, 200)).filter(Boolean).slice(0, 12);

    if (title.length < 4) throw new HttpError(400, "Course title must be at least 4 characters.");
    if (description.length < 20) throw new HttpError(400, "Please provide a fuller course description (20+ chars).");
    if (!isSafeUrl(thumbnailUrl)) throw new HttpError(400, "Invalid thumbnail URL.");

    const defaultThumbByCat: Record<string, string> = {
      "Web Development": "/assets/thumb-web-dev.jpg",
      "Programming": "/assets/thumb-python.svg",
      "Cybersecurity": "/assets/thumb-cyber.svg",
      "Data Science": "/assets/thumb-data.svg",
      "Graphic Design": "/assets/thumb-design.svg",
      "UI/UX Design": "/assets/thumb-design.svg",
      "Digital Marketing": "/assets/thumb-marketing.svg",
      "Photography": "/assets/thumb-photo.svg",
      "Business": "/assets/thumb-business.svg",
      "Communication": "/assets/thumb-business.svg",
    };

    const id = `c-${randomUUID()}`;
    const slug = `${slugify(title)}-${id.slice(2, 8)}`;

    withTransaction((db) => {
      db.prepare(`
        INSERT INTO courses (id, instructor_id, title, slug, short_description, description, thumbnail_url, category, difficulty, duration_hours, prerequisites, learning_objectives, status, is_exchangeable)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        me.id,
        title,
        slug,
        shortDescription || description.slice(0, 160),
        description,
        thumbnailUrl || defaultThumbByCat[category] || "/assets/thumb-web-dev.jpg",
        category,
        difficulty,
        durationHours,
        prerequisites,
        JSON.stringify(objectives),
        status,
        isExchangeable ? 1 : 0,
      );
      saveModules(id, body.modules);
    });

    const created = getDb().prepare("SELECT * FROM courses WHERE id = ?").get(id) as Record<string, unknown>;
    return jsonResponse({ course: hydrateCourse(created, me.id) }, 201);
  });

  router.put("/api/courses/:id", async (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const existing = db.prepare("SELECT * FROM courses WHERE id = ?").get(ctx.params.id) as Record<string, unknown> | undefined;
    if (!existing) throw new HttpError(404, "Course not found.");
    if (existing.instructor_id !== me.id) throw new HttpError(403, "You can only edit your own courses.");

    const body = await ctx.json();
    const title = cleanString(body.title ?? existing.title, 140);
    const shortDescription = cleanString(body.short_description ?? body.shortDescription ?? existing.short_description, 240);
    const description = cleanString(body.description ?? existing.description, 4000);
    const category = cleanString(body.category ?? existing.category, 60);
    const difficulty = ["Beginner", "Intermediate", "Advanced"].includes(String(body.difficulty))
      ? String(body.difficulty)
      : String(existing.difficulty);
    const durationHours = clampNumber(body.duration_hours ?? body.durationHours ?? existing.duration_hours, 0.5, 200, 4);
    const prerequisites = cleanString(body.prerequisites ?? existing.prerequisites, 600);
    const thumbnailUrl = cleanString(body.thumbnail_url ?? body.thumbnailUrl ?? existing.thumbnail_url, 400);
    const status = body.status === "published" || body.status === "draft" ? body.status : String(existing.status);
    const isExchangeable = body.is_exchangeable !== undefined ? (body.is_exchangeable ? 1 : 0) : Number(existing.is_exchangeable);
    const rawObjectives = body.learning_objectives ?? body.learningObjectives;
    const objectivesJson = Array.isArray(rawObjectives)
      ? JSON.stringify(rawObjectives.map((o: unknown) => cleanString(o, 200)).filter(Boolean).slice(0, 12))
      : String(existing.learning_objectives);

    if (title.length < 4) throw new HttpError(400, "Course title must be at least 4 characters.");
    if (!isSafeUrl(thumbnailUrl)) throw new HttpError(400, "Invalid thumbnail URL.");

    withTransaction((d) => {
      d.prepare(`
        UPDATE courses SET
          title = ?, short_description = ?, description = ?, thumbnail_url = ?, category = ?,
          difficulty = ?, duration_hours = ?, prerequisites = ?, learning_objectives = ?,
          status = ?, is_exchangeable = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(title, shortDescription, description, thumbnailUrl, category, difficulty, durationHours, prerequisites, objectivesJson, status, isExchangeable, ctx.params.id);
      if (Array.isArray(body.modules)) {
        saveModules(ctx.params.id, body.modules);
      }
    });

    const updated = db.prepare("SELECT * FROM courses WHERE id = ?").get(ctx.params.id) as Record<string, unknown>;
    return jsonResponse({ course: hydrateCourse(updated, me.id) });
  });

  router.delete("/api/courses/:id", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const res = db.prepare("DELETE FROM courses WHERE id = ? AND instructor_id = ?").run(ctx.params.id, me.id);
    if (res.changes === 0) throw new HttpError(404, "Course not found or you do not have permission.");
    return jsonResponse({ ok: true });
  });

  router.get("/api/courses/:id/learners", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const course = db.prepare("SELECT instructor_id, title FROM courses WHERE id = ?").get(ctx.params.id) as { instructor_id: string; title: string } | undefined;
    if (!course) throw new HttpError(404, "Course not found.");
    if (course.instructor_id !== me.id) throw new HttpError(403, "Forbidden.");
    const learners = db
      .prepare(`
        SELECT u.id, u.full_name, u.email, u.avatar_url, e.progress_percent, e.access_type, e.enrolled_at, e.last_accessed_at
        FROM enrolments e JOIN users u ON u.id = e.user_id
        WHERE e.course_id = ? ORDER BY e.enrolled_at DESC
      `)
      .all(ctx.params.id);
    return jsonResponse({ courseTitle: course.title, learners });
  });

  router.post("/api/courses/:id/enroll", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const course = db.prepare("SELECT id, title, instructor_id, status FROM courses WHERE id = ?").get(ctx.params.id) as Record<string, unknown> | undefined;
    if (!course || course.status !== "published") throw new HttpError(404, "Published course not found.");

    const existing = db.prepare("SELECT id FROM enrolments WHERE user_id = ? AND course_id = ?").get(me.id, ctx.params.id);
    if (existing) return jsonResponse({ ok: true, alreadyEnrolled: true });

    db.prepare(`
      INSERT INTO enrolments (id, user_id, course_id, progress_percent, completed_lesson_ids, access_type)
      VALUES (?, ?, ?, 0, '[]', 'enrolled')
    `).run(`enr-${randomUUID()}`, me.id, ctx.params.id);
    db.prepare("UPDATE courses SET enrolment_count = enrolment_count + 1 WHERE id = ?").run(ctx.params.id);

    if (course.instructor_id !== me.id) {
      db.prepare(`
        INSERT INTO notifications (id, user_id, type, title, body, link_path)
        VALUES (?, ?, 'enrolment', 'New Learner Enrolled', ?, ?)
      `).run(`n-${randomUUID()}`, String(course.instructor_id), `${me.full_name} enrolled in "${course.title}".`, `/courses/${ctx.params.id}`);
    }
    return jsonResponse({ ok: true }, 201);
  });

  router.post("/api/courses/:id/progress", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const lessonId = cleanString(body.lessonId, 100);
    const completed = Boolean(body.completed);
    const db = getDb();

    let enrolment = db
      .prepare("SELECT id, completed_lesson_ids FROM enrolments WHERE user_id = ? AND course_id = ?")
      .get(me.id, ctx.params.id) as { id: string; completed_lesson_ids: string } | undefined;

    if (!enrolment) {
      const id = `enr-${randomUUID()}`;
      db.prepare("INSERT INTO enrolments (id, user_id, course_id, progress_percent, completed_lesson_ids, access_type) VALUES (?, ?, ?, 0, '[]', 'enrolled')").run(id, me.id, ctx.params.id);
      db.prepare("UPDATE courses SET enrolment_count = enrolment_count + 1 WHERE id = ?").run(ctx.params.id);
      enrolment = { id, completed_lesson_ids: "[]" };
    }

    const set = new Set<string>(JSON.parse(enrolment.completed_lesson_ids || "[]"));
    if (completed) set.add(lessonId);
    else set.delete(lessonId);

    const totalLessons = (db
      .prepare(`
        SELECT COUNT(*) as c FROM lessons l
        JOIN course_modules m ON m.id = l.module_id
        WHERE m.course_id = ?
      `)
      .get(ctx.params.id) as { c: number }).c || 1;

    const ids = Array.from(set);
    const pct = Math.min(100, Math.round((ids.length / totalLessons) * 100));
    db.prepare("UPDATE enrolments SET completed_lesson_ids = ?, progress_percent = ?, last_accessed_at = datetime('now') WHERE id = ?")
      .run(JSON.stringify(ids), pct, enrolment.id);

    return jsonResponse({ progress_percent: pct, completed_lesson_ids: ids });
  });

  router.post("/api/courses/:id/reviews", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const rating = clampInt(body.rating, 1, 5, 5);
    const comment = cleanString(body.comment, 1000);
    if (!comment) throw new HttpError(400, "Please write a short review comment.");

    const db = getDb();
    const course = db.prepare("SELECT id, title, instructor_id FROM courses WHERE id = ?").get(ctx.params.id) as { id: string; title: string; instructor_id: string } | undefined;
    if (!course) throw new HttpError(404, "Course not found.");

    const id = `rv-${randomUUID()}`;
    db.prepare("INSERT INTO reviews (id, reviewer_id, target_type, course_id, rating, comment) VALUES (?, ?, 'course', ?, ?, ?)").run(id, me.id, course.id, rating, comment);
    const stats = db.prepare("SELECT AVG(rating) as avg, COUNT(*) as count FROM reviews WHERE target_type = 'course' AND course_id = ?").get(course.id) as { avg: number; count: number };
    db.prepare("UPDATE courses SET rating_avg = ?, rating_count = ? WHERE id = ?").run(Math.round(stats.avg * 10) / 10, stats.count, course.id);

    return jsonResponse({ id, rating, comment, rating_avg: Math.round(stats.avg * 10) / 10, rating_count: stats.count }, 201);
  });
}
