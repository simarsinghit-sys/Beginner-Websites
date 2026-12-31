import { api } from "../api.js";
import { icon } from "../icons.js";
import { CATEGORIES, state } from "../store.js";
import { avatarHtml, emptyStateHtml, esc, formatDate, openModal, statusBadge, toast } from "../ui.js";

function openSessionModal(mentor, onBooked) {
  const tomorrow = new Date(Date.now() + 86400_000 * 2).toISOString().slice(0, 10);
  openModal({
    title: `Book 1:1 Session with ${mentor.full_name}`,
    bodyHtml: `
      <form id="sess-form">
        <div class="field">
          <label>Topic / Doubt to solve</label>
          <input name="topic" class="input" placeholder="e.g. Debugging React useEffect loop" required>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Category</label>
            <select name="category" class="select">
              ${CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Duration</label>
            <select name="duration" class="select">
              <option value="30">30 minutes</option>
              <option value="45">45 minutes</option>
              <option value="60">60 minutes</option>
            </select>
          </div>
          <div class="field">
            <label>Preferred Date</label>
            <input name="date" type="date" class="input" value="${tomorrow}" required>
          </div>
          <div class="field">
            <label>Preferred Time</label>
            <input name="time" type="time" class="input" value="18:00" required>
          </div>
        </div>
        <div class="field">
          <label>Session Description</label>
          <textarea name="description" class="textarea" placeholder="Share context, repo links, or specific questions so your mentor can prepare..."></textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-lg" style="width:100%">Request Session</button>
      </form>
    `,
    onMount: (body, close) => {
      body.querySelector("#sess-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await api.post("/api/sessions", {
            mentorId: mentor.id,
            topic: e.target.topic.value.trim(),
            category: e.target.category.value,
            duration: Number(e.target.duration.value),
            date: e.target.date.value,
            time: e.target.time.value,
            description: e.target.description.value.trim(),
          });
          close();
          toast("Doubt session requested!", "success");
          if (onBooked) onBooked();
        } catch (err) { toast(err.message, "error"); }
      });
    },
  });
}

export async function renderSessions(main, navigate, query) {
  let activeTab = query.get("tab") || "mentors";
  const presetMentorId = query.get("mentor");

  main.innerHTML = `
    <div class="page-header">
      <div class="container">
        <div class="eyebrow">One-to-One Doubt Sessions</div>
        <h1>Get unstuck with personalized mentorship</h1>
        <p>Browse community mentors, schedule focused 1:1 sessions at a time that works for both of you, and track your session history.</p>
      </div>
    </div>
    <div class="page-body">
      <div class="container">
        <div class="tabs">
          <button type="button" class="tab-btn ${activeTab === "mentors" ? "active" : ""}" data-tab="mentors">Find Mentors</button>
          <button type="button" class="tab-btn ${activeTab === "upcoming" ? "active" : ""}" data-tab="upcoming">Upcoming Sessions</button>
          <button type="button" class="tab-btn ${activeTab === "history" ? "active" : ""}" data-tab="history">Session History</button>
        </div>
        <div id="sess-content"><div class="skeleton" style="height:240px"></div></div>
      </div>
    </div>
  `;

  const content = main.querySelector("#sess-content");

  const renderMentors = async () => {
    content.innerHTML = `
      <div class="filter-bar">
        <div class="input-icon-wrap search-slot">
          <span class="lead-icon">${icon("search", 16)}</span>
          <input id="mn-search" type="search" class="input" placeholder="Search mentors by subject, skill, or name...">
        </div>
        <select id="mn-cat" class="select">
          <option value="All">All Subjects</option>
          ${CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
        </select>
      </div>
      <div class="grid-2" id="mn-grid"></div>
    `;
    const grid = content.querySelector("#mn-grid");
    const sEl = content.querySelector("#mn-search");
    const cEl = content.querySelector("#mn-cat");

    const load = async () => {
      const p = new URLSearchParams({ mentors: "true" });
      if (sEl.value.trim()) p.set("q", sEl.value.trim());
      if (cEl.value !== "All") p.set("category", cEl.value);
      const { users } = await api.get(`/api/users?${p.toString()}`);
      const list = users.filter((u) => u.id !== state.user?.id);
      grid.innerHTML = list.length ? list.map((m, i) => `
        <div class="card card-pad">
          <div class="flex items-center gap-3 mb-3">
            ${avatarHtml(m, "avatar-lg")}
            <div>
              <a href="/users/${esc(m.id)}" class="font-semibold" style="font-size:1.03rem" data-link>${esc(m.full_name)}</a>
              <div class="text-xs text-muted">${esc(m.headline || "")}</div>
              <div class="text-xs text-muted">${esc(m.experience_years || 1)}+ yrs experience</div>
            </div>
          </div>
          <p class="text-sm mb-3">${esc(m.bio || "")}</p>
          <div class="flex gap-2 wrap mb-3">
            ${m.teach_skills.map((s) => `<span class="skill-chip teach">${esc(s.skill_name)}</span>`).join("")}
          </div>
          <div class="text-xs text-muted flex items-center gap-2 mb-4">${icon("clock", 13)} Availability: ${esc(m.availability || "Flexible")}</div>
          <div class="flex gap-2">
            <button type="button" class="btn btn-primary btn-sm" data-book="${i}" style="flex:1">${icon("calendar", 14)} Request 1:1 Session</button>
            <a href="/users/${esc(m.id)}" class="btn btn-secondary btn-sm" data-link>Profile</a>
          </div>
        </div>
      `).join("") : `<div style="grid-column:1/-1">${emptyStateHtml({ iconName: "users", title: "No mentors match", body: "Try another subject filter." })}</div>`;

      grid.querySelectorAll("[data-book]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!state.user) return navigate("/login?next=/sessions");
          openSessionModal(list[+btn.dataset.book], () => switchTab("upcoming"));
        });
      });

      if (presetMentorId && state.user) {
        const hit = list.find((m) => m.id === presetMentorId);
        if (hit) openSessionModal(hit, () => switchTab("upcoming"));
      }
    };

    let t;
    sEl.addEventListener("input", () => { clearTimeout(t); t = setTimeout(load, 200); });
    cEl.addEventListener("change", load);
    await load();
  };

  const renderList = async (historyMode) => {
    if (!state.user) {
      content.innerHTML = emptyStateHtml({
        iconName: "lock",
        title: "Sign in to view your sessions",
        body: "Track requested, confirmed, and completed 1:1 doubt-clearing sessions.",
        ctaHtml: `<a href="/login?next=/sessions" class="btn btn-primary" data-link>Sign in</a>`,
      });
      return;
    }
    const { sessions } = await api.get("/api/sessions");
    const list = sessions.filter((s) =>
      historyMode ? ["completed", "cancelled"].includes(s.status) : ["requested", "confirmed"].includes(s.status),
    );
    if (!list.length) {
      content.innerHTML = emptyStateHtml({
        iconName: "calendar",
        title: historyMode ? "No past sessions yet" : "No upcoming sessions",
        body: historyMode ? "Completed and cancelled sessions will appear here." : "Browse mentors to book a focused 1:1 session whenever you get stuck.",
        ctaHtml: historyMode ? "" : `<button type="button" class="btn btn-primary" id="btn-find-mn">Find a Mentor</button>`,
      });
      content.querySelector("#btn-find-mn")?.addEventListener("click", () => switchTab("mentors"));
      return;
    }

    content.innerHTML = `
      <div class="flex gap-3" style="flex-direction:column">
        ${list.map((s) => {
          const isMentor = s.role_in_session === "mentor";
          const partnerName = isMentor ? s.learner_name : s.mentor_name;
          return `
            <div class="card card-pad">
              <div class="flex items-center justify-between wrap gap-3 mb-2">
                <div>
                  <div class="flex items-center gap-2 wrap">
                    <h4 style="font-size:1.05rem">${esc(s.topic)}</h4>
                    ${statusBadge(s.status)}
                    <span class="badge">${isMentor ? "You mentor" : "You learn"}</span>
                  </div>
                  <div class="text-xs text-muted mt-2">
                    With <strong>${esc(partnerName)}</strong> · ${esc(s.skill_category)} · ${formatDate(s.scheduled_date)} at ${esc(s.scheduled_time)} (${esc(s.duration_minutes)} min)
                  </div>
                </div>
                ${s.meeting_link && s.status === "confirmed" ? `
                  <span class="badge badge-brand">${icon("video", 12)} Room ready (video integration placeholder)</span>
                ` : ""}
              </div>
              ${s.description ? `<p class="text-sm mb-3">${esc(s.description)}</p>` : ""}
              <div class="flex gap-2 wrap">
                ${s.status === "requested" && isMentor ? `
                  <button class="btn btn-primary btn-sm" data-sess-act="${esc(s.id)}:confirmed">${icon("check", 14)} Confirm Session</button>
                ` : ""}
                ${["requested", "confirmed"].includes(s.status) ? `
                  ${s.status === "confirmed" ? `<button class="btn btn-success btn-sm" data-sess-act="${esc(s.id)}:completed">Mark Completed</button>` : ""}
                  <button class="btn btn-danger btn-sm" data-sess-act="${esc(s.id)}:cancelled">Cancel</button>
                ` : ""}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    content.querySelectorAll("[data-sess-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const [id, status] = btn.dataset.sessAct.split(":");
        try {
          await api.patch(`/api/sessions/${id}`, { status });
          toast(`Session ${status}!`, "success");
          await renderList(historyMode);
        } catch (err) { toast(err.message, "error"); }
      });
    });
  };

  const switchTab = async (tab) => {
    activeTab = tab;
    main.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    content.innerHTML = `<div class="skeleton" style="height:220px"></div>`;
    if (tab === "mentors") await renderMentors();
    else if (tab === "upcoming") await renderList(false);
    else await renderList(true);
  };

  main.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  await switchTab(activeTab);
}
