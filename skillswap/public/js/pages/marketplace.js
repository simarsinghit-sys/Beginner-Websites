import { api } from "../api.js";
import { icon } from "../icons.js";
import { CATEGORIES, state } from "../store.js";
import { avatarHtml, emptyStateHtml, esc, formatDate, openModal, statusBadge, toast } from "../ui.js";

function openExchangeModal(targetUser, presetOffer = "", presetRequest = "", onSent) {
  const myTeach = (state.user?.skills || []).filter((s) => s.skill_type === "teach").map((s) => s.skill_name);
  const theirTeach = (targetUser.teach_skills || []).map((s) => s.skill_name);

  openModal({
    title: `Propose Skill Exchange with ${targetUser.full_name}`,
    bodyHtml: `
      <form id="ex-modal-form">
        <div class="field">
          <label>Skill I can teach</label>
          <input name="offeredSkill" class="input" list="ex-my-teach" value="${esc(presetOffer || myTeach[0] || "")}" placeholder="e.g. JavaScript, Python, Figma" required>
          <datalist id="ex-my-teach">${myTeach.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
        </div>
        <div class="field">
          <label>Skill I want to learn from ${esc(targetUser.full_name.split(" ")[0])}</label>
          <input name="requestedSkill" class="input" list="ex-their-teach" value="${esc(presetRequest || theirTeach[0] || "")}" placeholder="e.g. UI/UX Design, Cybersecurity" required>
          <datalist id="ex-their-teach">${theirTeach.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
        </div>
        <div class="field">
          <label>Intro message & preferred cadence</label>
          <textarea name="message" class="textarea" placeholder="Share your goals, availability, and how you'd like to collaborate..."></textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-lg" style="width:100%">Send Exchange Request</button>
      </form>
    `,
    onMount: (body, close) => {
      body.querySelector("#ex-modal-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await api.post("/api/exchanges", {
            recipientId: targetUser.id,
            offeredSkill: e.target.offeredSkill.value.trim(),
            requestedSkill: e.target.requestedSkill.value.trim(),
            message: e.target.message.value.trim(),
          });
          close();
          toast("Exchange request sent!", "success");
          if (onSent) onSent();
        } catch (err) { toast(err.message, "error"); }
      });
    },
  });
}

export async function renderMarketplace(main, navigate, query) {
  let activeTab = query.get("tab") || "matches";

  main.innerHTML = `
    <div class="page-header">
      <div class="container flex items-center justify-between wrap gap-4">
        <div>
          <div class="eyebrow">Skill Exchange Marketplace</div>
          <h1>Trade what you know for what you want to learn</h1>
          <p>Discover smart bidirectional matches, browse community members, and manage your peer-to-peer skill swaps.</p>
        </div>
        ${state.user
          ? `<a href="/profile" class="btn btn-secondary" data-link>${icon("edit", 15)} Edit My Skills</a>`
          : `<a href="/register" class="btn btn-primary" data-link>Create Profile to Match</a>`
        }
      </div>
    </div>

    <div class="page-body">
      <div class="container">
        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn ${activeTab === "matches" ? "active" : ""}" data-tab="matches">Smart Matches</button>
          <button type="button" class="tab-btn ${activeTab === "members" ? "active" : ""}" data-tab="members">Browse Members</button>
          <button type="button" class="tab-btn ${activeTab === "requests" ? "active" : ""}" data-tab="requests">My Exchanges</button>
        </div>
        <div id="mp-content"><div class="skeleton" style="height:240px"></div></div>
      </div>
    </div>
  `;

  const content = main.querySelector("#mp-content");

  const renderMatches = async () => {
    try {
      const { matches } = await api.get("/api/exchanges/matches");
      if (!matches.length) {
        content.innerHTML = emptyStateHtml({
          iconName: "swap",
          title: "No matches yet",
          body: state.user
            ? "Add skills you can teach and skills you want to learn on your profile so our matcher can surface peers."
            : "Browse community members to see what skills are available to trade.",
          ctaHtml: `<a href="${state.user ? "/profile" : "/register"}" class="btn btn-primary" data-link>${state.user ? "Update My Skills" : "Join SkillSwap"}</a>`,
        });
        return;
      }

      content.innerHTML = `
        <div class="grid-2">
          ${matches.map((m, idx) => {
            if (m.user_a && m.user_b) {
              return `
                <div class="card card-pad">
                  <div class="flex items-center justify-between mb-4">
                    <span class="badge badge-brand">${icon("sparkles", 12)} ${esc(m.match_score)}% Mutual Match</span>
                    <span class="text-xs text-muted">Community showcase</span>
                  </div>
                  <div class="match-diagram">
                    <div class="match-person">
                      <div class="flex items-center gap-2 mb-2">
                        ${avatarHtml(m.user_a, "avatar-sm")}
                        <strong class="text-sm">${esc(m.user_a.full_name)}</strong>
                      </div>
                      <span class="text-xs text-muted">Can teach</span>
                      <div class="mt-2"><span class="skill-chip teach">${esc(m.skill_a_teaches)}</span></div>
                    </div>
                    <div class="match-swap-icon">${icon("swap", 16)}</div>
                    <div class="match-person">
                      <div class="flex items-center gap-2 mb-2">
                        ${avatarHtml(m.user_b, "avatar-sm")}
                        <strong class="text-sm">${esc(m.user_b.full_name)}</strong>
                      </div>
                      <span class="text-xs text-muted">Can teach</span>
                      <div class="mt-2"><span class="skill-chip learn">${esc(m.skill_b_teaches)}</span></div>
                    </div>
                  </div>
                  <div class="flex gap-2 mt-4">
                    <a href="/users/${esc(m.user_a.id)}" class="btn btn-secondary btn-sm" style="flex:1" data-link>View ${esc(m.user_a.full_name.split(" ")[0])}</a>
                    <a href="/users/${esc(m.user_b.id)}" class="btn btn-secondary btn-sm" style="flex:1" data-link>View ${esc(m.user_b.full_name.split(" ")[0])}</a>
                  </div>
                </div>
              `;
            }

            return `
              <div class="card card-pad">
                <div class="flex items-center justify-between mb-3">
                  <span class="badge ${m.is_mutual ? "badge-brand" : "badge-info"}">${icon("sparkles", 12)} ${esc(m.match_score)}% ${m.is_mutual ? "Mutual Match" : "Skill Match"}</span>
                  <span class="text-xs text-muted">${esc(m.user.location || "Remote")}</span>
                </div>
                <div class="flex items-center gap-3 mb-3">
                  ${avatarHtml(m.user, "avatar-lg")}
                  <div>
                    <a href="/users/${esc(m.user.id)}" class="font-semibold" style="font-size:1.05rem" data-link>${esc(m.user.full_name)}</a>
                    <div class="text-xs text-muted">${esc(m.user.headline || "")}</div>
                  </div>
                </div>
                <div class="grid-2" style="gap:10px;background:var(--bg);padding:12px;border-radius:10px;border:1px solid var(--border);margin-bottom:14px">
                  <div>
                    <div class="text-xs text-muted font-semibold mb-2">They can teach</div>
                    <div class="flex gap-2 wrap">${(m.teach_skills || []).map((s) => `<span class="skill-chip teach">${esc(s.skill_name)}</span>`).join("") || `<span class="text-xs text-muted">None listed</span>`}</div>
                  </div>
                  <div>
                    <div class="text-xs text-muted font-semibold mb-2">They want to learn</div>
                    <div class="flex gap-2 wrap">${(m.learn_skills || []).map((s) => `<span class="skill-chip learn">${esc(s.skill_name)}</span>`).join("") || `<span class="text-xs text-muted">None listed</span>`}</div>
                  </div>
                </div>
                <div class="flex gap-2">
                  <button type="button" class="btn btn-primary btn-sm" data-match-req="${idx}" style="flex:1">${icon("swap", 14)} Send Exchange Request</button>
                  <a href="/users/${esc(m.user.id)}" class="btn btn-secondary btn-sm" data-link>Profile</a>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;

      content.querySelectorAll("[data-match-req]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!state.user) return navigate("/login?next=/marketplace");
          const m = matches[+btn.dataset.matchReq];
          openExchangeModal(
            { ...m.user, teach_skills: m.teach_skills },
            m.i_teach_them?.[0] || "",
            m.they_teach_me?.[0] || "",
            () => { activeTab = "requests"; switchTab("requests"); },
          );
        });
      });
    } catch (err) {
      content.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    }
  };

  const renderMembers = async () => {
    content.innerHTML = `
      <div class="filter-bar">
        <div class="input-icon-wrap search-slot">
          <span class="lead-icon">${icon("search", 16)}</span>
          <input id="mb-search" type="search" class="input" placeholder="Search by name or skill (e.g. Python, Figma, SEO)...">
        </div>
        <select id="mb-cat" class="select">
          <option value="All">All Categories</option>
          ${CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
        </select>
      </div>
      <div class="grid-2" id="mb-grid"><div class="skeleton" style="height:220px"></div><div class="skeleton" style="height:220px"></div></div>
    `;
    const grid = content.querySelector("#mb-grid");
    const sEl = content.querySelector("#mb-search");
    const cEl = content.querySelector("#mb-cat");

    const load = async () => {
      const p = new URLSearchParams();
      if (sEl.value.trim()) p.set("q", sEl.value.trim());
      if (cEl.value !== "All") p.set("category", cEl.value);
      const { users } = await api.get(`/api/users?${p.toString()}`);
      const list = users.filter((u) => u.id !== state.user?.id);
      grid.innerHTML = list.length ? list.map((u, idx) => `
        <div class="card card-pad">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-3">
              ${avatarHtml(u, "avatar-lg")}
              <div>
                <a href="/users/${esc(u.id)}" class="font-semibold" style="font-size:1.03rem" data-link>${esc(u.full_name)}</a>
                <div class="text-xs text-muted">${esc(u.headline || "")}</div>
                ${u.location ? `<div class="text-xs text-muted">${esc(u.location)}</div>` : ""}
              </div>
            </div>
            ${u.rating_count > 0 ? `<span class="badge badge-accent">★ ${u.rating_avg.toFixed(1)}</span>` : ""}
          </div>
          <div class="mb-3">
            <div class="text-xs font-semibold text-muted mb-2">Skills I Can Teach</div>
            <div class="flex gap-2 wrap">${u.teach_skills.map((s) => `<span class="skill-chip teach">${esc(s.skill_name)}</span>`).join("") || `<span class="text-xs text-muted">None listed yet</span>`}</div>
          </div>
          <div class="mb-4">
            <div class="text-xs font-semibold text-muted mb-2">Skills I Want to Learn</div>
            <div class="flex gap-2 wrap">${u.learn_skills.map((s) => `<span class="skill-chip learn">${esc(s.skill_name)}</span>`).join("") || `<span class="text-xs text-muted">Open to suggestions</span>`}</div>
          </div>
          <div class="flex gap-2">
            <button type="button" class="btn btn-primary btn-sm" data-mem-ex="${idx}" style="flex:1">${icon("swap", 14)} Request Exchange</button>
            <a href="/users/${esc(u.id)}" class="btn btn-secondary btn-sm" data-link>View Profile</a>
          </div>
        </div>
      `).join("") : `<div style="grid-column:1/-1">${emptyStateHtml({ iconName: "users", title: "No members found", body: "Try a different skill keyword or category filter." })}</div>`;

      grid.querySelectorAll("[data-mem-ex]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!state.user) return navigate("/login?next=/marketplace");
          openExchangeModal(list[+btn.dataset.memEx], "", "", () => { switchTab("requests"); });
        });
      });
    };

    let t;
    sEl.addEventListener("input", () => { clearTimeout(t); t = setTimeout(load, 200); });
    cEl.addEventListener("change", load);
    await load();
  };

  const renderRequests = async () => {
    if (!state.user) {
      content.innerHTML = emptyStateHtml({
        iconName: "lock",
        title: "Sign in to manage your exchanges",
        body: "Track incoming, outgoing, active, and completed skill barter requests from one place.",
        ctaHtml: `<a href="/login?next=/marketplace?tab=requests" class="btn btn-primary" data-link>Sign in</a>`,
      });
      return;
    }

    const { exchanges } = await api.get("/api/exchanges");
    if (!exchanges.length) {
      content.innerHTML = emptyStateHtml({
        iconName: "swap",
        title: "No exchange requests yet",
        body: "Explore Smart Matches or Browse Members to send your first skill barter proposal.",
        ctaHtml: `<button type="button" class="btn btn-primary" id="go-matches-btn">Browse Smart Matches</button>`,
      });
      content.querySelector("#go-matches-btn")?.addEventListener("click", () => switchTab("matches"));
      return;
    }

    content.innerHTML = `
      <div class="flex gap-3" style="flex-direction:column">
        ${exchanges.map((ex) => {
          const isIncoming = ex.direction === "incoming";
          const partnerName = isIncoming ? ex.requester_name : ex.recipient_name;
          const partnerId = isIncoming ? ex.requester_id : ex.recipient_id;
          const partnerAvatar = isIncoming ? ex.requester_avatar : ex.recipient_avatar;
          return `
            <div class="card card-pad">
              <div class="flex items-center justify-between wrap gap-3 mb-3">
                <div class="flex items-center gap-3">
                  ${avatarHtml({ full_name: partnerName, avatar_url: partnerAvatar })}
                  <div>
                    <div class="flex items-center gap-2 wrap">
                      <a href="/users/${esc(partnerId)}" class="font-semibold" data-link>${esc(partnerName)}</a>
                      <span class="badge">${isIncoming ? "Incoming" : "Outgoing"}</span>
                      ${statusBadge(ex.status)}
                    </div>
                    <div class="text-xs text-muted mt-2">
                      ${isIncoming ? "Offers" : "You offer"} <strong style="color:var(--brand-dark)">${esc(ex.offered_skill)}</strong>
                      ⇄ ${isIncoming ? "Wants" : "For"} <strong style="color:var(--accent)">${esc(ex.requested_skill)}</strong>
                      ${ex.course_title ? ` · Linked course: <a href="/courses/${esc(ex.course_slug)}" style="color:var(--brand);font-weight:600" data-link>${esc(ex.course_title)}</a>` : ""}
                    </div>
                  </div>
                </div>
                <span class="text-xs text-muted">${formatDate(ex.updated_at || ex.created_at)}</span>
              </div>
              ${ex.message ? `<p class="text-sm mb-4" style="padding:10px 14px;background:var(--bg);border-radius:8px;border:1px solid var(--border)">${esc(ex.message)}</p>` : ""}
              <div class="flex gap-2 wrap">
                ${ex.status === "pending" && isIncoming ? `
                  <button class="btn btn-primary btn-sm" data-ex-action="${esc(ex.id)}:accepted">${icon("check", 14)} Accept</button>
                  <button class="btn btn-danger btn-sm" data-ex-action="${esc(ex.id)}:rejected">${icon("x", 14)} Reject</button>
                ` : ""}
                ${ex.status === "pending" && !isIncoming ? `
                  <button class="btn btn-danger btn-sm" data-ex-action="${esc(ex.id)}:cancelled">Cancel Request</button>
                ` : ""}
                ${ex.status === "accepted" ? `
                  <button class="btn btn-primary btn-sm" data-ex-action="${esc(ex.id)}:in_progress">Start Exchange</button>
                  <button class="btn btn-success btn-sm" data-ex-action="${esc(ex.id)}:completed">Mark Completed</button>
                ` : ""}
                ${ex.status === "in_progress" ? `
                  <button class="btn btn-success btn-sm" data-ex-action="${esc(ex.id)}:completed">${icon("check", 14)} Mark Completed</button>
                ` : ""}
                ${["accepted", "in_progress", "completed"].includes(ex.status) ? `
                  <a href="/messages?with=${esc(partnerId)}" class="btn btn-secondary btn-sm" data-link>${icon("message", 14)} Message</a>
                  <a href="/sessions?mentor=${esc(partnerId)}" class="btn btn-ghost btn-sm" data-link>${icon("calendar", 14)} Schedule 1:1</a>
                ` : ""}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    content.querySelectorAll("[data-ex-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const [id, status] = btn.dataset.exAction.split(":");
        try {
          await api.patch(`/api/exchanges/${id}`, { status });
          toast(`Exchange updated to ${status.replace("_", " ")}`, "success");
          await renderRequests();
        } catch (err) { toast(err.message, "error"); }
      });
    });
  };

  const switchTab = async (tab) => {
    activeTab = tab;
    main.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    content.innerHTML = `<div class="skeleton" style="height:220px"></div>`;
    if (tab === "matches") await renderMatches();
    else if (tab === "members") await renderMembers();
    else await renderRequests();
  };

  main.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  await switchTab(activeTab);
}
