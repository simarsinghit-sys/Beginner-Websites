import { api } from "../api.js";
import { icon } from "../icons.js";
import { state } from "../store.js";
import { courseCardHtml, emptyStateHtml, esc, formatDate, statusBadge } from "../ui.js";

export function dashSidebar(active) {
  const items = [
    ["dashboard", "Dashboard", "home", "/dashboard"],
    ["explore", "Explore", "compass", "/explore"],
    ["my-courses", "My Courses", "book", "/my-courses"],
    ["marketplace", "My Exchanges", "swap", "/marketplace?tab=requests"],
    ["roadmaps", "Roadmaps", "layers", "/roadmaps"],
    ["sessions", "Doubt Sessions", "calendar", "/sessions?tab=upcoming"],
    ["messages", "Messages", "message", "/messages"],
    ["profile", "My Profile", "user", "/profile"],
    ["settings", "Settings", "settings", "/settings"],
  ];
  return `
    <aside class="dash-sidebar" aria-label="Dashboard navigation">
      ${items.map(([id, label, ic, href]) => `
        <a href="${href}" class="dash-nav-item ${active === id ? "active" : ""}" data-link>
          ${icon(ic, 17)}<span>${esc(label)}</span>
        </a>
      `).join("")}
    </aside>
  `;
}

export async function renderDashboard(main, navigate) {
  if (!state.user) return navigate("/login?next=/dashboard");

  main.innerHTML = `
    <div class="dash-shell">
      ${dashSidebar("dashboard")}
      <div class="dash-main" id="dash-content"><div class="skeleton" style="height:300px"></div></div>
    </div>
  `;

  const el = main.querySelector("#dash-content");
  try {
    const d = await api.get("/api/dashboard");
    const first = (d.profile.full_name || "Learner").split(" ")[0];

    el.innerHTML = `
      <div class="flex items-center justify-between wrap gap-4 mb-6">
        <div>
          <div class="eyebrow">Personal Dashboard</div>
          <h1 style="font-size:1.95rem">Welcome back, ${esc(first)}</h1>
          <p class="text-sm mt-2">Here's a live snapshot of your learning, teaching, exchanges, and upcoming sessions.</p>
        </div>
        <div class="flex gap-2 wrap">
          <a href="/marketplace" class="btn btn-secondary" data-link>${icon("swap", 15)} Find Match</a>
          <a href="/courses/new" class="btn btn-primary" data-link>${icon("plus", 15)} Create Course</a>
        </div>
      </div>

      ${d.profile_completion < 100 ? `
        <div class="card card-pad mb-6" style="background:var(--brand-soft);border-color:var(--brand-border)">
          <div class="flex items-center justify-between wrap gap-3 mb-2">
            <div>
              <h4 style="color:var(--brand-dark)">Profile Completion: ${esc(d.profile_completion)}%</h4>
              <p class="text-xs text-muted">Complete your bio, location, and teach/learn skills to get stronger peer exchange matches.</p>
            </div>
            <a href="/profile" class="btn btn-primary btn-sm" data-link>Complete Profile</a>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${esc(d.profile_completion)}%"></div></div>
        </div>
      ` : ""}

      <div class="grid-4 mb-6">
        <div class="card stat-card"><span class="stat-label">Courses Enrolled</span><span class="stat-value">${esc(d.stats.learning_count)}</span></div>
        <div class="card stat-card"><span class="stat-label">Courses I Teach</span><span class="stat-value">${esc(d.stats.teaching_count)}</span></div>
        <div class="card stat-card"><span class="stat-label">Active Exchanges</span><span class="stat-value">${esc(d.stats.active_exchanges_count)}</span></div>
        <div class="card stat-card"><span class="stat-label">Avg Learning Progress</span><span class="stat-value">${esc(d.stats.avg_progress)}%</span></div>
      </div>

      <div class="grid-2 mb-6" style="gap:22px">
        <div class="card card-pad">
          <div class="flex items-center justify-between mb-4">
            <h3>My Learning</h3>
            <a href="/my-courses" class="btn-link text-sm" data-link>View all</a>
          </div>
          ${d.my_learning.length ? d.my_learning.slice(0, 4).map((c) => `
            <a href="/courses/${esc(c.slug)}" class="flex items-center justify-between gap-3" style="padding:10px 0;border-bottom:1px solid var(--border)" data-link>
              <div style="flex:1;min-width:0">
                <div class="text-sm font-semibold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.title)}</div>
                <div class="text-xs text-muted mb-2">${esc(c.instructor_name)} · ${esc(c.category)}</div>
                <div class="progress-track"><div class="progress-fill" style="width:${esc(c.progress_percent)}%"></div></div>
              </div>
              <span class="text-xs font-semibold" style="color:var(--brand)">${esc(c.progress_percent)}%</span>
            </a>
          `).join("") : `<p class="text-sm text-muted">You haven't enrolled in any courses yet. <a href="/explore" style="color:var(--brand);font-weight:600" data-link>Explore courses →</a></p>`}
        </div>

        <div class="card card-pad">
          <div class="flex items-center justify-between mb-4">
            <h3>Courses I Teach</h3>
            <a href="/courses/new" class="btn-link text-sm" data-link>+ New course</a>
          </div>
          ${d.courses_i_teach.length ? d.courses_i_teach.slice(0, 4).map((c) => `
            <div class="flex items-center justify-between gap-3" style="padding:10px 0;border-bottom:1px solid var(--border)">
              <div style="min-width:0">
                <a href="/courses/${esc(c.slug)}" class="text-sm font-semibold" data-link>${esc(c.title)}</a>
                <div class="text-xs text-muted">${esc(c.enrolment_count)} learners · ${statusBadge(c.status)}</div>
              </div>
              <a href="/courses/${esc(c.id)}/edit" class="btn btn-secondary btn-sm" data-link>Edit</a>
            </div>
          `).join("") : `<p class="text-sm text-muted">Share what you know by creating your first course. <a href="/courses/new" style="color:var(--brand);font-weight:600" data-link>Start teaching →</a></p>`}
        </div>
      </div>

      <div class="grid-2 mb-6" style="gap:22px">
        <div class="card card-pad">
          <div class="flex items-center justify-between mb-4">
            <h3>Active Skill Exchanges</h3>
            <a href="/marketplace?tab=requests" class="btn-link text-sm" data-link>Manage</a>
          </div>
          ${d.active_exchanges.length ? d.active_exchanges.map((ex) => `
            <div class="flex items-center justify-between gap-2" style="padding:10px 0;border-bottom:1px solid var(--border)">
              <div>
                <div class="text-sm font-semibold">${esc(ex.partner_name)}</div>
                <div class="text-xs text-muted">${esc(ex.offered_skill)} ⇄ ${esc(ex.requested_skill)}</div>
              </div>
              ${statusBadge(ex.status)}
            </div>
          `).join("") : `<p class="text-sm text-muted">No active exchanges yet. <a href="/marketplace" style="color:var(--brand);font-weight:600" data-link>Find a match →</a></p>`}
        </div>

        <div class="card card-pad">
          <div class="flex items-center justify-between mb-4">
            <h3>Upcoming Doubt Sessions</h3>
            <a href="/sessions?tab=upcoming" class="btn-link text-sm" data-link>View all</a>
          </div>
          ${d.upcoming_sessions.length ? d.upcoming_sessions.map((s) => `
            <div class="flex items-center justify-between gap-2" style="padding:10px 0;border-bottom:1px solid var(--border)">
              <div>
                <div class="text-sm font-semibold">${esc(s.topic)}</div>
                <div class="text-xs text-muted">with ${esc(s.partner_name)} · ${formatDate(s.scheduled_date)} at ${esc(s.scheduled_time)}</div>
              </div>
              ${statusBadge(s.status)}
            </div>
          `).join("") : `<p class="text-sm text-muted">No sessions scheduled. <a href="/sessions" style="color:var(--brand);font-weight:600" data-link>Find a mentor →</a></p>`}
        </div>
      </div>

      <div class="grid-2 mb-6" style="gap:22px">
        <div class="card card-pad">
          <div class="flex items-center justify-between mb-4">
            <h3>Roadmap Progress</h3>
            <a href="/roadmaps" class="btn-link text-sm" data-link>Explore</a>
          </div>
          ${d.roadmaps_progress.length ? d.roadmaps_progress.map((r) => `
            <a href="/roadmaps/${esc(r.slug)}" style="display:block;padding:10px 0;border-bottom:1px solid var(--border)" data-link>
              <div class="flex justify-between text-sm font-semibold mb-2">
                <span>${esc(r.title)}</span>
                <span style="color:var(--brand)">${esc(r.progress_percent)}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${esc(r.progress_percent)}%"></div></div>
              <div class="text-xs text-muted mt-2">${esc(r.completed_count)} of ${esc(r.total_count)} topics completed</div>
            </a>
          `).join("") : `<p class="text-sm text-muted">Start a structured learning roadmap to track milestones.</p>`}
        </div>

        <div class="card card-pad">
          <div class="flex items-center justify-between mb-4">
            <h3>Notifications & Recent Activity</h3>
            <button type="button" id="dash-read-all" class="btn-link text-sm">Mark all read</button>
          </div>
          ${d.notifications.length ? d.notifications.slice(0, 5).map((n) => `
            <a href="${esc(n.link_path || "/dashboard")}" style="display:block;padding:9px 0;border-bottom:1px solid var(--border);opacity:${n.is_read ? 0.72 : 1}" data-link>
              <div class="flex items-center justify-between gap-2">
                <strong class="text-sm">${esc(n.title)}</strong>
                ${n.is_read ? "" : `<span class="badge badge-brand">New</span>`}
              </div>
              <div class="text-xs text-muted">${esc(n.body)}</div>
            </a>
          `).join("") : `<p class="text-sm text-muted">You're all caught up!</p>`}
        </div>
      </div>

      ${d.recommended_courses.length ? `
        <div>
          <div class="flex items-center justify-between mb-4">
            <h3>Recommended For You</h3>
            <a href="/explore" class="btn-link text-sm" data-link>Browse all</a>
          </div>
          <div class="grid-4">${d.recommended_courses.map(courseCardHtml).join("")}</div>
        </div>
      ` : ""}
    `;

    el.querySelector("#dash-read-all")?.addEventListener("click", async () => {
      await api.post("/api/notifications/read-all", {});
      renderDashboard(main, navigate);
    });
  } catch (err) {
    el.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
  }
}

export async function renderMyCourses(main, navigate) {
  if (!state.user) return navigate("/login?next=/my-courses");
  main.innerHTML = `
    <div class="dash-shell">
      ${dashSidebar("my-courses")}
      <div class="dash-main" id="mc-content"><div class="skeleton" style="height:260px"></div></div>
    </div>
  `;
  const el = main.querySelector("#mc-content");
  const data = await api.get("/api/courses/mine");
  el.innerHTML = `
    <div class="flex items-center justify-between wrap gap-3 mb-6">
      <div>
        <h1 style="font-size:1.9rem">My Courses</h1>
        <p class="text-sm text-muted mt-2">Courses you're learning and courses you've created as an instructor.</p>
      </div>
      <a href="/courses/new" class="btn btn-primary" data-link>${icon("plus", 16)} New Course</a>
    </div>

    <h3 class="mb-3">Enrolled Courses (${data.learning.length})</h3>
    ${data.learning.length ? `<div class="grid-3 mb-6">${data.learning.map((c) => `
      <div class="card card-hover" style="overflow:hidden">
        <a href="/courses/${esc(c.slug)}" data-link>
          <img class="course-thumb" src="${esc(c.thumbnail_url || "/assets/thumb-web-dev.jpg")}" alt="${esc(c.title)}">
          <div class="card-pad">
            <span class="badge badge-brand">${esc(c.category)}</span>
            <h4 class="mt-2">${esc(c.title)}</h4>
            <div class="text-xs text-muted mt-2 mb-3">${esc(c.instructor_name)}</div>
            <div class="flex justify-between text-xs font-semibold mb-2"><span>Progress</span><span style="color:var(--brand)">${esc(c.progress_percent)}%</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${esc(c.progress_percent)}%"></div></div>
          </div>
        </a>
      </div>
    `).join("")}</div>` : `<div class="mb-6">${emptyStateHtml({ iconName: "book", title: "No enrolled courses yet", body: "Explore courses created by the community and begin learning.", ctaHtml: `<a href="/explore" class="btn btn-primary" data-link>Explore Courses</a>` })}</div>`}

    <h3 class="mb-3">Courses I Teach (${data.teaching.length})</h3>
    ${data.teaching.length ? `<div class="grid-3">${data.teaching.map((c) => `
      <div class="card card-pad">
        <div class="flex justify-between items-center mb-2">
          <span class="badge">${esc(c.category)}</span>
          ${statusBadge(c.status)}
        </div>
        <h4>${esc(c.title)}</h4>
        <div class="text-xs text-muted mt-2 mb-4">${esc(c.enrolment_count)} learners enrolled · ${esc(c.duration_hours)}h</div>
        <div class="flex gap-2">
          <a href="/courses/${esc(c.slug)}" class="btn btn-secondary btn-sm" style="flex:1" data-link>View</a>
          <a href="/courses/${esc(c.id)}/edit" class="btn btn-primary btn-sm" style="flex:1" data-link>Edit</a>
        </div>
      </div>
    `).join("")}</div>` : emptyStateHtml({ iconName: "edit", title: "Share your expertise", body: "Publish your first course so learners can discover and exchange with you.", ctaHtml: `<a href="/courses/new" class="btn btn-primary" data-link>Create Course</a>` })}
  `;
}
