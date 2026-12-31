import { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "../server/db/schema.ts";
import { setDbForTests } from "../server/db/database.ts";
import { seedIfEmpty } from "../server/db/seed.ts";
import { createHandler } from "../server/main.ts";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA_SQL);
  setDbForTests(db);
  seedIfEmpty();
  return createHandler();
}

async function req(
  handler: (r: Request) => Promise<Response>,
  path: string,
  opts: { method?: string; body?: unknown; token?: string } = {},
) {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.token) headers["Authorization"] = `Bearer ${opts.token}`;
  const res = await handler(
    new Request(`http://localhost:8000${path}`, {
      method: opts.method || "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    }),
  );
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { res, status: res.status, data, headers: res.headers };
}

Deno.test("SkillSwap full-stack API, workflows, and security checks", async () => {
  const handler = setup();

  // 1. Health & Security headers
  const health = await req(handler, "/api/health");
  assert(health.status === 200 && health.data.status === "ok", "health endpoint failed");
  assert(health.headers.get("x-content-type-options") === "nosniff", "missing nosniff header");
  assert(health.headers.get("x-frame-options") === "SAMEORIGIN", "missing frame header");

  // 2. Register validation & success
  const weak = await req(handler, "/api/auth/register", {
    method: "POST",
    body: { fullName: "Test User", email: "weak@test.com", password: "123", confirmPassword: "123", acceptTerms: true },
  });
  assert(weak.status === 400, "weak password should fail");

  const regA = await req(handler, "/api/auth/register", {
    method: "POST",
    body: {
      fullName: "Alex Rivera",
      email: "alex@example.com",
      password: "Password123",
      confirmPassword: "Password123",
      acceptTerms: true,
    },
  });
  assert(regA.status === 201 && typeof regA.data.token === "string", "user A registration failed");
  const tokenA = String(regA.data.token);
  const userAId = String((regA.data.user as { id: string }).id);

  // Duplicate email rejected
  const dup = await req(handler, "/api/auth/register", {
    method: "POST",
    body: { fullName: "Dup", email: "alex@example.com", password: "Password123", confirmPassword: "Password123", acceptTerms: true },
  });
  assert(dup.status === 409, "duplicate email should return 409");

  // 3. Login demo user (Maya) & bad password check
  const badLogin = await req(handler, "/api/auth/login", {
    method: "POST",
    body: { email: "maya@skillswap.org", password: "wrongpassword" },
  });
  assert(badLogin.status === 401, "invalid password should return 401");

  const mayaLogin = await req(handler, "/api/auth/login", {
    method: "POST",
    body: { email: "maya@skillswap.org", password: "SkillSwap2026!" },
  });
  assert(mayaLogin.status === 200, "demo login failed");
  const tokenMaya = String(mayaLogin.data.token);
  const mayaId = String((mayaLogin.data.user as { id: string }).id);

  // 4. Skills CRUD & Mutual Match detection (Alex teaches UI/UX, wants Rust/Python; Sofia teaches Python)
  await req(handler, "/api/users/me/skills", {
    method: "POST",
    token: tokenA,
    body: { skillName: "UI/UX Design", category: "UI/UX Design", skillType: "teach", proficiency: "Expert" },
  });
  await req(handler, "/api/users/me/skills", {
    method: "POST",
    token: tokenA,
    body: { skillName: "JavaScript", category: "Web Development", skillType: "learn" },
  });

  const matches = await req(handler, "/api/exchanges/matches", { token: tokenA });
  assert(matches.status === 200, "matches endpoint failed");
  const matchList = matches.data.matches as Array<{ user: { id: string }; is_mutual: boolean; match_score: number }>;
  const mayaMatch = matchList.find((m) => m.user.id === mayaId);
  assert(Boolean(mayaMatch && mayaMatch.is_mutual), "expected mutual match between Alex and Maya");

  // 5. Course Creation, Authorization, Filtering & Progress
  const createdCourse = await req(handler, "/api/courses", {
    method: "POST",
    token: tokenA,
    body: {
      title: "Rapid Wireframing for Developers",
      short_description: "Turn rough ideas into clean screens quickly.",
      description: "A concise, hands-on workshop teaching developers practical visual hierarchy and Figma wireframing.",
      category: "UI/UX Design",
      difficulty: "Beginner",
      duration_hours: 3,
      status: "published",
      learning_objectives: ["Design balanced layouts", "Prototype user flows"],
      modules: [
        { title: "Foundations", lessons: [{ title: "Layout Rhythm", lesson_type: "video", duration_minutes: 15 }] },
      ],
    },
  });
  assert(createdCourse.status === 201, "course creation failed");
  const courseId = String((createdCourse.data.course as { id: string }).id);

  // Verify Maya cannot edit Alex's course
  const unauthorizedEdit = await req(handler, `/api/courses/${courseId}`, {
    method: "PUT",
    token: tokenMaya,
    body: { title: "Hijacked Title" },
  });
  assert(unauthorizedEdit.status === 403, "expected 403 when editing another user's course");

  // Verify course shows up in search
  const explore = await req(handler, "/api/courses?q=Wireframing");
  assert((explore.data.courses as unknown[]).length === 1, "published course must appear in explore search");

  // 6. Exchange Request Workflow -> Auto-enrol -> In Progress -> Completed
  const exCreate = await req(handler, "/api/exchanges", {
    method: "POST",
    token: tokenMaya,
    body: {
      recipientId: userAId,
      courseId,
      offeredSkill: "JavaScript",
      requestedSkill: "UI/UX Design",
      message: "Let's trade JS coaching for wireframing feedback!",
    },
  });
  assert(exCreate.status === 201, "exchange creation failed");
  const exId = String((exCreate.data.exchange as { id: string }).id);

  // Requester (Maya) cannot accept her own request
  const selfAccept = await req(handler, `/api/exchanges/${exId}`, {
    method: "PATCH",
    token: tokenMaya,
    body: { status: "accepted" },
  });
  assert(selfAccept.status === 403, "requester must not accept own exchange");

  // Recipient (Alex) accepts
  const accepted = await req(handler, `/api/exchanges/${exId}`, {
    method: "PATCH",
    token: tokenA,
    body: { status: "accepted" },
  });
  assert(accepted.status === 200 && (accepted.data.exchange as { status: string }).status === "accepted", "accept failed");

  // Verify Maya is auto-enrolled in the linked course
  const courseCheck = await req(handler, `/api/courses/${courseId}`, { token: tokenMaya });
  assert(Boolean((courseCheck.data.course as { enrolment: unknown }).enrolment), "accepting course exchange should auto-enroll requester");

  // Complete exchange
  await req(handler, `/api/exchanges/${exId}`, { method: "PATCH", token: tokenA, body: { status: "in_progress" } });
  const completed = await req(handler, `/api/exchanges/${exId}`, { method: "PATCH", token: tokenMaya, body: { status: "completed" } });
  assert((completed.data.exchange as { status: string }).status === "completed", "complete exchange failed");

  // 7. Learning Roadmaps progress persistence
  const rmStart = await req(handler, "/api/roadmaps/rm-python/start", { method: "POST", token: tokenA });
  assert(rmStart.status === 200, "roadmap start failed");
  const rmProg = await req(handler, "/api/roadmaps/rm-python/topics", {
    method: "POST",
    token: tokenA,
    body: { topicId: "py-syn", completed: true },
  });
  assert((rmProg.data.roadmap as { completed_topic_ids: string[] }).completed_topic_ids.includes("py-syn"), "roadmap topic progress failed");

  // 8. Doubt Sessions
  const sess = await req(handler, "/api/sessions", {
    method: "POST",
    token: tokenA,
    body: {
      mentorId: mayaId,
      topic: "Async JavaScript Q&A",
      category: "Web Development",
      date: "2026-12-29",
      time: "17:00",
      duration: 30,
      description: "Understanding promise chaining.",
    },
  });
  assert(sess.status === 201, "session booking failed");
  const sessId = String((sess.data.session as { id: string }).id);
  const confirm = await req(handler, `/api/sessions/${sessId}`, { method: "PATCH", token: tokenMaya, body: { status: "confirmed" } });
  assert((confirm.data.session as { status: string }).status === "confirmed", "session confirm failed");

  // 9. Messaging & Dashboard
  const msg = await req(handler, "/api/messages", {
    method: "POST",
    token: tokenA,
    body: { recipientId: mayaId, body: "Thanks for confirming our session!" },
  });
  assert(msg.status === 201, "message send failed");

  const dash = await req(handler, "/api/dashboard", { token: tokenMaya });
  assert(dash.status === 200 && Number((dash.data.stats as { teaching_count: number }).teaching_count) >= 1, "dashboard aggregation failed");

  // 10. Path traversal attempt blocked safely
  const traversal = await req(handler, "/uploads/../../server/config.ts");
  assert(traversal.status === 404, "path traversal must return 404");

  // 11. Forgot password flow
  const forgot = await req(handler, "/api/auth/forgot-password", { method: "POST", body: { email: "alex@example.com" } });
  assert(forgot.status === 200 && typeof forgot.data.resetToken === "string", "forgot password flow failed");
  const reset = await req(handler, "/api/auth/reset-password", {
    method: "POST",
    body: { token: forgot.data.resetToken, password: "NewPassword456" },
  });
  assert(reset.status === 200, "password reset failed");
  const newLogin = await req(handler, "/api/auth/login", { method: "POST", body: { email: "alex@example.com", password: "NewPassword456" } });
  assert(newLogin.status === 200, "login with reset password failed");
});
