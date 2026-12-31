import { api } from "../api.js";
import { icon } from "../icons.js";
import { state } from "../store.js";
import { emptyStateHtml, esc, toast } from "../ui.js";

export async function renderRoadmaps(main) {
  main.innerHTML = `
    <div class="page-header">
      <div class="container">
        <div class="eyebrow">Learning Roadmaps</div>
        <h1>Structured paths to guide your growth</h1>
        <p>Follow clear stages from fundamentals to capstone projects, track every topic you master, and jump into matching peer courses.</p>
      </div>
    </div>
    <div class="page-body">
      <div class="container">
        <div class="grid-3" id="rm-grid">
          <div class="skeleton" style="height:210px"></div>
          <div class="skeleton" style="height:210px"></div>
          <div class="skeleton" style="height:210px"></div>
        </div>
      </div>
    </div>
  `;

  try {
    const { roadmaps } = await api.get("/api/roadmaps");
    main.querySelector("#rm-grid").innerHTML = roadmaps.map((r) => `
      <a href="/roadmaps/${esc(r.slug)}" class="card card-pad card-hover" data-link style="display:flex;flex-direction:column">
        <div class="flex items-center justify-between mb-3">
          <span class="cat-icon">${icon(r.icon_name || "compass", 18)}</span>
          <span class="badge">${esc(r.difficulty)}</span>
        </div>
        <h3>${esc(r.title)}</h3>
        <p class="text-sm mt-2" style="flex:1">${esc(r.description)}</p>
        ${r.started ? `
          <div class="mt-4">
            <div class="flex justify-between text-xs font-semibold mb-2">
              <span style="color:var(--brand)">In Progress</span>
              <span>${esc(r.progress_percent)}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${esc(r.progress_percent)}%"></div></div>
          </div>
        ` : ""}
        <div class="flex items-center justify-between text-xs text-muted mt-4" style="padding-top:12px;border-top:1px solid var(--border)">
          <span>${esc(r.stage_count)} stages · ${esc(r.total_topics)} topics</span>
          <span>~${esc(r.estimated_hours)} hrs</span>
        </div>
      </a>
    `).join("");
  } catch (err) {
    main.querySelector("#rm-grid").innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
  }
}

export async function renderRoadmapDetail(main, navigate, _query, params) {
  main.innerHTML = `<div class="container section"><div class="skeleton" style="height:280px"></div></div>`;

  let rm;
  try {
    const res = await api.get(`/api/roadmaps/${encodeURIComponent(params.id)}`);
    rm = res.roadmap;
  } catch (err) {
    main.innerHTML = `<div class="container section">${emptyStateHtml({
      iconName: "compass",
      title: "Roadmap not found",
      body: err.message,
      ctaHtml: `<a href="/roadmaps" class="btn btn-primary" data-link>All Roadmaps</a>`,
    })}</div>`;
    return;
  }

  const draw = () => {
    main.innerHTML = `
      <div class="page-header">
        <div class="container">
          <div class="flex items-center gap-2 text-xs text-muted mb-3">
            <a href="/roadmaps" data-link>Roadmaps</a><span>/</span><span>${esc(rm.category)}</span>
          </div>
          <div class="flex items-center justify-between wrap gap-4">
            <div style="max-width:720px">
              <h1>${esc(rm.title)}</h1>
              <p>${esc(rm.description)}</p>
              <div class="flex items-center gap-3 mt-4 wrap">
                <span class="badge">${esc(rm.difficulty)}</span>
                <span class="badge">${esc(rm.stage_count)} Stages</span>
                <span class="badge">${esc(rm.total_topics)} Topics</span>
                <span class="badge">~${esc(rm.estimated_hours)} hours</span>
              </div>
            </div>
            <div class="card card-pad" style="min-width:260px">
              <div class="flex items-center justify-between text-sm font-semibold mb-2">
                <span>Overall Progress</span>
                <span style="color:var(--brand)">${esc(rm.progress_percent)}%</span>
              </div>
              <div class="progress-track mb-3"><div class="progress-fill" style="width:${esc(rm.progress_percent)}%"></div></div>
              <div class="text-xs text-muted mb-3">${esc(rm.completed_topic_ids.length)} of ${esc(rm.total_topics)} topics completed</div>
              ${!rm.started
                ? `<button type="button" id="rm-start-btn" class="btn btn-primary" style="width:100%">Start Roadmap</button>`
                : `<span class="badge badge-success" style="width:100%;justify-content:center">${icon("check", 13)} Tracking Active</span>`
              }
            </div>
          </div>
        </div>
      </div>

      <div class="page-body">
        <div class="container" style="max-width:920px">
          ${rm.stages.map((st) => `
            <div class="roadmap-stage">
              <h3 class="mb-2">${esc(st.title)}</h3>
              ${st.topics.map((t) => `
                <div class="topic-row ${t.completed ? "done" : ""}">
                  <button type="button" class="topic-check" data-topic-toggle="${esc(t.id)}" aria-label="Toggle ${esc(t.title)}">
                    ${t.completed ? icon("check", 13) : ""}
                  </button>
                  <div style="flex:1">
                    <div class="font-semibold text-sm">${esc(t.title)}</div>
                    <p class="text-xs mt-2" style="margin-top:3px">${esc(t.summary)}</p>
                    ${t.recommended_courses?.length ? `
                      <div class="flex gap-2 wrap mt-2">
                        ${t.recommended_courses.map((c) => `
                          <a href="/courses/${esc(c.slug)}" class="badge badge-brand" data-link>
                            ${icon("book", 11)} ${esc(c.title)}
                          </a>
                        `).join("")}
                      </div>
                    ` : ""}
                  </div>
                </div>
              `).join("")}
            </div>
          `).join("")}
        </div>
      </div>
    `;

    main.querySelector("#rm-start-btn")?.addEventListener("click", async () => {
      if (!state.user) return navigate(`/login?next=/roadmaps/${encodeURIComponent(rm.slug)}`);
      try {
        const res = await api.post(`/api/roadmaps/${rm.id}/start`, {});
        rm = res.roadmap;
        toast("Roadmap started! Check off topics as you learn.", "success");
        draw();
      } catch (err) { toast(err.message, "error"); }
    });

    main.querySelectorAll("[data-topic-toggle]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!state.user) return navigate(`/login?next=/roadmaps/${encodeURIComponent(rm.slug)}`);
        const topicId = btn.dataset.topicToggle;
        const done = rm.completed_topic_ids.includes(topicId);
        try {
          const res = await api.post(`/api/roadmaps/${rm.id}/topics`, { topicId, completed: !done });
          rm = res.roadmap;
          draw();
        } catch (err) { toast(err.message, "error"); }
      });
    });
  };

  draw();
}
