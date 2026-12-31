import { api } from "../api.js";
import { icon } from "../icons.js";
import { state } from "../store.js";
import { avatarHtml, emptyStateHtml, esc, formatDate, openModal, toast } from "../ui.js";

export async function renderCourseDetail(main, navigate, _query, params) {
  main.innerHTML = `<div class="container section"><div class="skeleton" style="height:260px"></div></div>`;

  let course;
  try {
    const res = await api.get(`/api/courses/${encodeURIComponent(params.id)}`);
    course = res.course;
  } catch (err) {
    main.innerHTML = `<div class="container section">${emptyStateHtml({
      iconName: "book",
      title: "Course unavailable",
      body: err.message,
      ctaHtml: `<a href="/explore" class="btn btn-primary" data-link>Back to Explore</a>`,
    })}</div>`;
    return;
  }

  const isOwner = state.user && course.instructor?.id === state.user.id;
  const completedSet = new Set(course.enrolment?.completed_lesson_ids || []);
  const totalLessons = course.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);

  const render = () => {
    main.innerHTML = `
      <section class="course-hero">
        <div class="container course-detail-grid">
          <div>
            <div class="flex items-center gap-2 wrap mb-3">
              <a href="/explore" class="text-xs font-semibold text-muted" data-link>Explore</a>
              <span class="text-xs text-muted">/</span>
              <span class="badge badge-brand">${esc(course.category)}</span>
              <span class="badge">${esc(course.difficulty)}</span>
              ${course.status === "draft" ? `<span class="badge badge-accent">Draft</span>` : ""}
            </div>
            <h1>${esc(course.title)}</h1>
            <p class="mt-3" style="font-size:1.05rem;line-height:1.6">${esc(course.short_description)}</p>
            <div class="flex items-center gap-4 wrap mt-4 text-sm text-muted">
              <span class="flex items-center gap-2" style="color:var(--accent);font-weight:600">
                ${icon("star", 15)} ${Number(course.rating_avg || 0).toFixed(1)} (${esc(course.rating_count)} reviews)
              </span>
              <span class="flex items-center gap-2">${icon("clock", 15)} ${esc(course.duration_hours)} hours</span>
              <span class="flex items-center gap-2">${icon("users", 15)} ${esc(course.enrolment_count)} learners</span>
              <span class="flex items-center gap-2">${icon("book", 15)} ${esc(totalLessons)} lessons</span>
            </div>
            ${course.instructor ? `
              <a href="/users/${esc(course.instructor.id)}" class="flex items-center gap-3 mt-6" style="display:inline-flex" data-link>
                ${avatarHtml(course.instructor)}
                <div>
                  <div class="text-sm font-semibold">${esc(course.instructor.full_name)}</div>
                  <div class="text-xs text-muted">${esc(course.instructor.headline || "Course Instructor")}</div>
                </div>
              </a>
            ` : ""}
          </div>

          <div class="card" style="overflow:hidden">
            <img src="${esc(course.thumbnail_url || "/assets/thumb-web-dev.jpg")}" alt="${esc(course.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-bottom:1px solid var(--border)">
            <div class="card-pad">
              ${course.enrolment ? `
                <div class="flex items-center justify-between text-xs font-semibold mb-2">
                  <span>Your Progress</span>
                  <span style="color:var(--brand)">${esc(course.enrolment.progress_percent)}%</span>
                </div>
                <div class="progress-track mb-4"><div class="progress-fill" style="width:${esc(course.enrolment.progress_percent)}%"></div></div>
              ` : `
                <div class="flex items-center gap-2 mb-3">
                  <span class="badge badge-accent">${icon("swap", 12)} Available via Skill Exchange</span>
                </div>
              `}
              ${isOwner ? `
                <div class="flex gap-2" style="flex-direction:column">
                  <a href="/courses/${esc(course.id)}/edit" class="btn btn-primary" data-link>${icon("edit", 16)} Edit Course</a>
                  <button type="button" id="btn-learners" class="btn btn-secondary">${icon("users", 16)} Manage Learners</button>
                </div>
              ` : `
                <div class="flex gap-2" style="flex-direction:column">
                  ${course.enrolment
                    ? `<a href="#curriculum" class="btn btn-primary">${icon("check", 16)} Enrolled · Continue Learning</a>`
                    : `<button type="button" id="btn-exchange-req" class="btn btn-primary btn-lg">${icon("swap", 16)} Request Skill Exchange</button>
                       <button type="button" id="btn-enroll" class="btn btn-secondary">Enroll Directly (Free)</button>`
                  }
                </div>
              `}
              <div class="text-xs text-muted mt-4" style="padding-top:12px;border-top:1px solid var(--border)">
                Includes ${course.modules.length} modules, downloadable resources & peer Q&A eligibility.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="page-body">
        <div class="container course-detail-grid">
          <div>
            ${course.learning_objectives.length ? `
              <div class="card card-pad mb-6">
                <h3 class="mb-3">What you'll learn</h3>
                <div class="grid-2" style="gap:10px">
                  ${course.learning_objectives.map((o) => `
                    <div class="flex gap-2 text-sm" style="align-items:flex-start">
                      <span style="color:var(--brand);flex-shrink:0;margin-top:2px">${icon("check", 16)}</span>
                      <span>${esc(o)}</span>
                    </div>
                  `).join("")}
                </div>
              </div>
            ` : ""}

            <div class="mb-6">
              <h3 class="mb-3">About this course</h3>
              <p style="line-height:1.72;white-space:pre-line">${esc(course.description)}</p>
            </div>

            ${course.prerequisites ? `
              <div class="card card-pad mb-6" style="background:var(--bg-subtle)">
                <h4 class="mb-2">Prerequisites</h4>
                <p class="text-sm">${esc(course.prerequisites)}</p>
              </div>
            ` : ""}

            <div id="curriculum" class="mb-6">
              <h3 class="mb-3">Curriculum</h3>
              ${course.modules.length ? course.modules.map((m) => `
                <div class="module-card">
                  <div class="module-head">
                    <div>
                      <div class="font-semibold text-sm">${esc(m.title)}</div>
                      ${m.description ? `<div class="text-xs text-muted">${esc(m.description)}</div>` : ""}
                    </div>
                    <span class="text-xs text-muted">${m.lessons.length} lesson${m.lessons.length === 1 ? "" : "s"}</span>
                  </div>
                  ${m.lessons.map((l) => {
                    const done = completedSet.has(l.id);
                    const ic = l.lesson_type === "pdf" ? "file" : l.lesson_type === "article" ? "book" : "video";
                    return `
                      <div class="lesson-row">
                        <div class="flex items-center gap-3">
                          <button type="button" class="topic-check ${done ? "done" : ""}" data-lesson-toggle="${esc(l.id)}"
                            style="${done ? "background:var(--brand);border-color:var(--brand);color:#fff" : ""}"
                            title="${done ? "Mark incomplete" : "Mark completed"}" aria-label="Toggle lesson completion">
                            ${done ? icon("check", 12) : ""}
                          </button>
                          <div>
                            <div class="text-sm font-semibold flex items-center gap-2">
                              <span style="color:var(--ink-muted)">${icon(ic, 14)}</span>
                              ${esc(l.title)}
                            </div>
                            ${l.summary ? `<div class="text-xs text-muted">${esc(l.summary)}</div>` : ""}
                            ${l.content_url ? `<a href="${esc(l.content_url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold" style="color:var(--brand)">Open resource →</a>` : ""}
                          </div>
                        </div>
                        <span class="text-xs text-muted" style="white-space:nowrap">${esc(l.duration_minutes)} min</span>
                      </div>
                    `;
                  }).join("")}
                </div>
              `).join("") : `<p class="text-muted text-sm">The instructor is finalizing curriculum modules.</p>`}
            </div>

            <div>
              <h3 class="mb-3">Student Reviews (${course.reviews.length})</h3>
              ${state.user ? `
                <form id="review-form" class="card card-pad mb-4">
                  <div class="flex items-center justify-between gap-3 wrap mb-3">
                    <h4 class="text-sm">Leave a review</h4>
                    <select name="rating" class="select" style="width:auto;min-height:34px">
                      <option value="5">5 ★ — Excellent</option>
                      <option value="4">4 ★ — Great</option>
                      <option value="3">3 ★ — Helpful</option>
                      <option value="2">2 ★ — Needs work</option>
                      <option value="1">1 ★ — Poor</option>
                    </select>
                  </div>
                  <textarea name="comment" class="textarea" placeholder="Share what you learned or how the peer exchange helped..." required></textarea>
                  <button type="submit" class="btn btn-primary btn-sm mt-3">Post Review</button>
                </form>
              ` : ""}
              <div class="flex gap-3" style="flex-direction:column">
                ${course.reviews.length ? course.reviews.map((rv) => `
                  <div class="card card-pad">
                    <div class="flex items-center justify-between mb-2">
                      <div class="flex items-center gap-2">
                        ${avatarHtml(rv, "avatar-sm")}
                        <span class="text-sm font-semibold">${esc(rv.reviewer_name)}</span>
                      </div>
                      <span class="text-xs" style="color:var(--accent);font-weight:700">${"★".repeat(rv.rating)}</span>
                    </div>
                    <p class="text-sm">${esc(rv.comment)}</p>
                    <div class="text-xs text-muted mt-2">${formatDate(rv.created_at)}</div>
                  </div>
                `).join("") : `<p class="text-sm text-muted">No reviews yet. Be the first to review this course.</p>`}
              </div>
            </div>
          </div>

          <aside>
            ${course.instructor ? `
              <div class="card card-pad">
                <h4 class="mb-3">About the Instructor</h4>
                <div class="flex items-center gap-3 mb-3">
                  ${avatarHtml(course.instructor, "avatar-lg")}
                  <div>
                    <div class="font-semibold">${esc(course.instructor.full_name)}</div>
                    <div class="text-xs text-muted">${esc(course.instructor.headline || "")}</div>
                    ${course.instructor.location ? `<div class="text-xs text-muted flex items-center gap-2 mt-2">${icon("mapPin", 12)} ${esc(course.instructor.location)}</div>` : ""}
                  </div>
                </div>
                <p class="text-sm mb-3">${esc(course.instructor.bio || "")}</p>
                <div class="flex gap-2 wrap mb-4">
                  ${(course.instructor.teach_skills || []).map((s) => `<span class="skill-chip teach">${esc(s.skill_name)}</span>`).join("")}
                </div>
                <div class="flex gap-2">
                  <a href="/users/${esc(course.instructor.id)}" class="btn btn-secondary btn-sm" style="flex:1" data-link>View Profile</a>
                  ${!isOwner ? `<a href="/sessions?mentor=${esc(course.instructor.id)}" class="btn btn-ghost btn-sm" style="flex:1" data-link>1:1 Session</a>` : ""}
                </div>
              </div>
            ` : ""}
          </aside>
        </div>
      </section>
    `;

    // Listeners
    main.querySelector("#btn-enroll")?.addEventListener("click", async () => {
      if (!state.user) return navigate(`/login?next=/courses/${encodeURIComponent(course.slug)}`);
      try {
        await api.post(`/api/courses/${course.id}/enroll`, {});
        toast("Enrolled in course!", "success");
        renderCourseDetail(main, navigate, _query, params);
      } catch (err) { toast(err.message, "error"); }
    });

    main.querySelector("#btn-exchange-req")?.addEventListener("click", () => {
      if (!state.user) return navigate(`/login?next=/courses/${encodeURIComponent(course.slug)}`);
      const myTeach = (state.user.skills || []).filter((s) => s.skill_type === "teach").map((s) => s.skill_name);
      openModal({
        title: `Request Exchange for "${course.title}"`,
        bodyHtml: `
          <form id="course-ex-form">
            <p class="text-sm mb-4">Offer one of your skills to <strong>${esc(course.instructor?.full_name)}</strong> in exchange for access and collaborative learning.</p>
            <div class="field">
              <label>Skill you will teach in return</label>
              <input name="offeredSkill" class="input" list="my-skills-list" value="${esc(myTeach[0] || "")}" placeholder="e.g. Graphic Design, Python, SEO" required>
              <datalist id="my-skills-list">${myTeach.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
            </div>
            <div class="field">
              <label>Skill / topic you want to learn</label>
              <input name="requestedSkill" class="input" value="${esc(course.category)}" required>
            </div>
            <div class="field">
              <label>Message</label>
              <textarea name="message" class="textarea" placeholder="Introduce yourself and suggest how you'd like to swap knowledge..."></textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%">Send Exchange Request</button>
          </form>
        `,
        onMount: (body, close) => {
          body.querySelector("#course-ex-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
              await api.post("/api/exchanges", {
                recipientId: course.instructor.id,
                courseId: course.id,
                offeredSkill: e.target.offeredSkill.value.trim(),
                requestedSkill: e.target.requestedSkill.value.trim(),
                message: e.target.message.value.trim(),
              });
              close();
              toast("Exchange request sent! You'll be notified once accepted.", "success");
            } catch (err) { toast(err.message, "error"); }
          });
        },
      });
    });

    main.querySelector("#btn-learners")?.addEventListener("click", async () => {
      try {
        const res = await api.get(`/api/courses/${course.id}/learners`);
        openModal({
          title: `Enrolled Learners (${res.learners.length})`,
          bodyHtml: res.learners.length
            ? res.learners.map((l) => `
              <div class="flex items-center justify-between" style="padding:10px 0;border-bottom:1px solid var(--border)">
                <div class="flex items-center gap-3">
                  ${avatarHtml(l, "avatar-sm")}
                  <div><div class="text-sm font-semibold">${esc(l.full_name)}</div><div class="text-xs text-muted">${esc(l.access_type)} · Joined ${formatDate(l.enrolled_at)}</div></div>
                </div>
                <span class="badge badge-brand">${esc(l.progress_percent)}% done</span>
              </div>
            `).join("")
            : `<p class="text-sm text-muted">No learners enrolled yet.</p>`,
        });
      } catch (err) { toast(err.message, "error"); }
    });

    main.querySelectorAll("[data-lesson-toggle]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!state.user) return navigate(`/login?next=/courses/${encodeURIComponent(course.slug)}`);
        const lid = btn.dataset.lessonToggle;
        const next = !completedSet.has(lid);
        try {
          const res = await api.post(`/api/courses/${course.id}/progress`, { lessonId: lid, completed: next });
          if (next) completedSet.add(lid); else completedSet.delete(lid);
          course.enrolment = { ...(course.enrolment || {}), progress_percent: res.progress_percent, completed_lesson_ids: res.completed_lesson_ids };
          toast(next ? "Lesson marked complete" : "Lesson unmarked", "success");
          render();
        } catch (err) { toast(err.message, "error"); }
      });
    });

    main.querySelector("#review-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api.post(`/api/courses/${course.id}/reviews`, {
          rating: Number(e.target.rating.value),
          comment: e.target.comment.value.trim(),
        });
        toast("Review submitted!", "success");
        renderCourseDetail(main, navigate, _query, params);
      } catch (err) { toast(err.message, "error"); }
    });
  };

  render();
}
