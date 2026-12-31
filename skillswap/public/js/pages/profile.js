import { api } from "../api.js";
import { icon } from "../icons.js";
import { CATEGORIES, setState, state } from "../store.js";
import { avatarHtml, courseCardHtml, emptyStateHtml, esc, formatDate, statusBadge, toast } from "../ui.js";
import { dashSidebar } from "./dashboard.js";

export async function renderProfile(main, navigate, _query, params) {
  const isSelfRoute = !params?.id || params.id === state.user?.id;
  if (isSelfRoute && !state.user) return navigate("/login?next=/profile");
  const targetId = isSelfRoute ? state.user.id : params.id;

  const contentWrap = (inner) =>
    isSelfRoute
      ? `<div class="dash-shell">${dashSidebar("profile")}<div class="dash-main">${inner}</div></div>`
      : `<div class="page-body"><div class="container">${inner}</div></div>`;

  main.innerHTML = contentWrap(`<div class="skeleton" style="height:280px"></div>`);

  let profile;
  try {
    const res = await api.get(`/api/users/${encodeURIComponent(targetId)}`);
    profile = res.user;
  } catch (err) {
    main.innerHTML = contentWrap(emptyStateHtml({ iconName: "user", title: "Profile not found", body: err.message }));
    return;
  }

  const draw = () => {
    main.innerHTML = contentWrap(`
      <div class="card card-pad mb-6">
        <div class="flex items-center justify-between wrap gap-4">
          <div class="flex items-center gap-4">
            ${avatarHtml(profile, "avatar-xl")}
            <div>
              <div class="flex items-center gap-2 wrap">
                <h1 style="font-size:1.75rem">${esc(profile.full_name)}</h1>
                ${profile.is_mentor ? `<span class="badge badge-brand">Mentor</span>` : ""}
              </div>
              <div class="text-sm text-muted mt-2">${esc(profile.headline || "SkillSwap Community Member")}</div>
              <div class="flex items-center gap-4 wrap mt-2 text-xs text-muted">
                ${profile.location ? `<span class="flex items-center gap-2">${icon("mapPin", 13)} ${esc(profile.location)}</span>` : ""}
                <span>${esc(profile.experience_years || 1)}+ yrs experience</span>
                <span>${esc(profile.courses_published.length)} published · ${esc(profile.courses_completed)} completed</span>
                ${profile.rating_count > 0 ? `<span style="color:var(--accent);font-weight:600">★ ${profile.rating_avg.toFixed(1)} (${profile.rating_count})</span>` : ""}
              </div>
            </div>
          </div>
          ${isSelfRoute
            ? `<button type="button" id="edit-prof-toggle" class="btn btn-secondary">${icon("edit", 15)} Edit Profile</button>`
            : `<div class="flex gap-2 wrap">
                 <a href="/messages?with=${esc(profile.id)}" class="btn btn-secondary btn-sm" data-link>${icon("message", 14)} Message</a>
                 <a href="/sessions?mentor=${esc(profile.id)}" class="btn btn-primary btn-sm" data-link>${icon("calendar", 14)} 1:1 Session</a>
               </div>`
          }
        </div>
        ${profile.bio ? `<p class="mt-4 text-sm" style="line-height:1.68;max-width:760px">${esc(profile.bio)}</p>` : ""}
      </div>

      ${isSelfRoute ? `
        <div id="edit-prof-card" class="card card-pad mb-6" style="display:none">
          <h3 class="mb-4">Edit Profile Details</h3>
          <form id="prof-form">
            <div class="form-grid">
              <div class="field"><label>Full Name</label><input name="full_name" class="input" value="${esc(profile.full_name)}" required></div>
              <div class="field"><label>Headline</label><input name="headline" class="input" value="${esc(profile.headline || "")}" placeholder="e.g. Product Designer & Mentor"></div>
              <div class="field"><label>Location (optional)</label><input name="location" class="input" value="${esc(profile.location || "")}" placeholder="City, Country"></div>
              <div class="field"><label>Availability</label><input name="availability" class="input" value="${esc(profile.availability || "")}" placeholder="Weekends & Evenings"></div>
              <div class="field"><label>Years of Experience</label><input name="experience_years" type="number" min="0" max="60" class="input" value="${esc(profile.experience_years || 1)}"></div>
              <div class="field"><label>Profile Photo</label><input id="prof-avatar" type="file" accept="image/png,image/jpeg,image/webp" class="input" style="padding:7px"></div>
            </div>
            <div class="field"><label>Biography</label><textarea name="bio" class="textarea">${esc(profile.bio || "")}</textarea></div>
            <label class="flex items-center gap-2 text-sm mb-4" style="cursor:pointer">
              <input type="checkbox" name="is_mentor" ${profile.is_mentor ? "checked" : ""}> List me as available for 1:1 doubt-clearing mentorship
            </label>
            <button type="submit" class="btn btn-primary">Save Changes</button>
          </form>
        </div>
      ` : ""}

      <div class="grid-2 mb-6" style="gap:20px">
        <div class="card card-pad">
          <h3 class="mb-3">Skills I Can Teach</h3>
          <div class="flex gap-2 wrap mb-4">
            ${profile.teach_skills.map((s) => `
              <span class="skill-chip teach">${esc(s.skill_name)} <small style="opacity:.7;margin-left:4px">${esc(s.proficiency)}</small>
                ${isSelfRoute ? `<button type="button" data-del-skill="${esc(s.id)}" style="background:none;border:none;cursor:pointer;margin-left:5px;color:inherit;padding:0" aria-label="Remove">×</button>` : ""}
              </span>
            `).join("") || `<span class="text-sm text-muted">No teaching skills listed yet.</span>`}
          </div>
          ${isSelfRoute ? `
            <form data-add-skill="teach" class="flex gap-2 wrap">
              <input name="skillName" class="input" placeholder="Add skill (e.g. React)" style="flex:1;min-width:130px" required>
              <select name="category" class="select" style="width:auto">${CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
              <select name="proficiency" class="select" style="width:auto"><option>Intermediate</option><option>Advanced</option><option>Expert</option><option>Beginner</option></select>
              <button type="submit" class="btn btn-primary btn-sm">Add</button>
            </form>
          ` : ""}
        </div>

        <div class="card card-pad">
          <h3 class="mb-3">Skills I Want to Learn</h3>
          <div class="flex gap-2 wrap mb-4">
            ${profile.learn_skills.map((s) => `
              <span class="skill-chip learn">${esc(s.skill_name)}
                ${isSelfRoute ? `<button type="button" data-del-skill="${esc(s.id)}" style="background:none;border:none;cursor:pointer;margin-left:5px;color:inherit;padding:0" aria-label="Remove">×</button>` : ""}
              </span>
            `).join("") || `<span class="text-sm text-muted">No learning interests listed yet.</span>`}
          </div>
          ${isSelfRoute ? `
            <form data-add-skill="learn" class="flex gap-2 wrap">
              <input name="skillName" class="input" placeholder="Add skill (e.g. Figma)" style="flex:1;min-width:130px" required>
              <select name="category" class="select" style="width:auto">${CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
              <button type="submit" class="btn btn-primary btn-sm">Add</button>
            </form>
          ` : ""}
        </div>
      </div>

      ${profile.courses_published.length ? `
        <div class="mb-6">
          <h3 class="mb-3">Courses Published</h3>
          <div class="grid-3">${profile.courses_published.map((c) => courseCardHtml({ ...c, instructor_name: profile.full_name })).join("")}</div>
        </div>
      ` : ""}

      <div class="grid-2" style="gap:20px">
        <div class="card card-pad">
          <h3 class="mb-3">Exchange History</h3>
          ${profile.exchange_history.length ? profile.exchange_history.map((e) => `
            <div class="flex items-center justify-between" style="padding:9px 0;border-bottom:1px solid var(--border)">
              <div>
                <div class="text-sm font-semibold">${esc(e.partner_name)}</div>
                <div class="text-xs text-muted">${esc(e.offered_skill)} ⇄ ${esc(e.requested_skill)}</div>
              </div>
              ${statusBadge(e.status)}
            </div>
          `).join("") : `<p class="text-sm text-muted">No completed or active exchanges yet.</p>`}
        </div>

        <div class="card card-pad">
          <h3 class="mb-3">Reviews & Ratings</h3>
          ${!isSelfRoute && state.user ? `
            <form id="user-rev-form" class="mb-4" style="padding-bottom:14px;border-bottom:1px solid var(--border)">
              <div class="flex gap-2 mb-2">
                <select name="rating" class="select" style="width:auto"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select>
                <input name="comment" class="input" placeholder="Leave feedback on mentoring or an exchange..." required>
                <button type="submit" class="btn btn-primary btn-sm">Post</button>
              </div>
            </form>
          ` : ""}
          ${profile.reviews.length ? profile.reviews.map((r) => `
            <div style="padding:9px 0;border-bottom:1px solid var(--border)">
              <div class="flex justify-between text-xs mb-2">
                <strong>${esc(r.reviewer_name)}</strong>
                <span style="color:var(--accent)">${"★".repeat(r.rating)}</span>
              </div>
              <p class="text-sm">${esc(r.comment)}</p>
              <div class="text-xs text-muted">${formatDate(r.created_at)}</div>
            </div>
          `).join("") : `<p class="text-sm text-muted">No member reviews yet.</p>`}
        </div>
      </div>
    `);

    if (isSelfRoute) {
      let avatarUrl = profile.avatar_url || "";
      main.querySelector("#edit-prof-toggle")?.addEventListener("click", () => {
        const card = main.querySelector("#edit-prof-card");
        card.style.display = card.style.display === "none" ? "block" : "none";
      });
      main.querySelector("#prof-avatar")?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const res = await api.upload(file);
          avatarUrl = res.url;
          toast("Photo uploaded! Click Save Changes to apply.", "success");
        } catch (err) { toast(err.message, "error"); }
      });
      main.querySelector("#prof-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target;
        try {
          const res = await api.put("/api/users/me", {
            full_name: f.full_name.value.trim(),
            headline: f.headline.value.trim(),
            location: f.location.value.trim(),
            availability: f.availability.value.trim(),
            experience_years: Number(f.experience_years.value) || 1,
            bio: f.bio.value.trim(),
            avatar_url: avatarUrl,
            is_mentor: f.is_mentor.checked,
          });
          profile = res.user;
          setState({ user: { ...state.user, ...res.user } });
          toast("Profile updated!", "success");
          draw();
        } catch (err) { toast(err.message, "error"); }
      });
      main.querySelectorAll("[data-add-skill]").forEach((form) => {
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const skillType = form.dataset.addSkill;
          try {
            await api.post("/api/users/me/skills", {
              skillName: form.skillName.value.trim(),
              category: form.category.value,
              skillType,
              proficiency: form.proficiency?.value || "Beginner",
            });
            const [meRes, pRes] = await Promise.all([api.get("/api/auth/me"), api.get(`/api/users/${targetId}`)]);
            profile = pRes.user;
            setState({ user: meRes.user });
            toast("Skill added!", "success");
            draw();
          } catch (err) { toast(err.message, "error"); }
        });
      });
      main.querySelectorAll("[data-del-skill]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            await api.del(`/api/users/me/skills/${btn.dataset.delSkill}`);
            const [meRes, pRes] = await Promise.all([api.get("/api/auth/me"), api.get(`/api/users/${targetId}`)]);
            profile = pRes.user;
            setState({ user: meRes.user });
            draw();
          } catch (err) { toast(err.message, "error"); }
        });
      });
    } else {
      main.querySelector("#user-rev-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await api.post(`/api/users/${targetId}/reviews`, {
            rating: Number(e.target.rating.value),
            comment: e.target.comment.value.trim(),
          });
          const res = await api.get(`/api/users/${targetId}`);
          profile = res.user;
          toast("Review posted!", "success");
          draw();
        } catch (err) { toast(err.message, "error"); }
      });
    }
  };

  draw();
}

export function renderSettings(main, navigate) {
  if (!state.user) return navigate("/login?next=/settings");
  main.innerHTML = `
    <div class="dash-shell">
      ${dashSidebar("settings")}
      <div class="dash-main" style="max-width:720px">
        <h1 style="font-size:1.9rem" class="mb-2">Account Settings</h1>
        <p class="text-sm text-muted mb-6">Manage your password, notifications, and account preferences.</p>

        <div class="card card-pad mb-6">
          <h3 class="mb-4">Change Password</h3>
          <form id="pw-form">
            <div class="field"><label>Current Password</label><input name="currentPassword" type="password" class="input" required></div>
            <div class="field"><label>New Password</label><input name="newPassword" type="password" class="input" placeholder="8+ chars, letter & number" required></div>
            <button type="submit" class="btn btn-primary">Update Password</button>
          </form>
        </div>

        <div class="card card-pad">
          <h3 class="mb-2">Session & Security</h3>
          <p class="text-sm text-muted mb-4">Signed in as <strong>${esc(state.user.email)}</strong>. Sessions are stored in HttpOnly, SameSite=Lax cookies.</p>
          <button type="button" id="settings-logout" class="btn btn-danger">${icon("logout", 15)} Sign out</button>
        </div>
      </div>
    </div>
  `;

  main.querySelector("#pw-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/api/auth/change-password", {
        currentPassword: e.target.currentPassword.value,
        newPassword: e.target.newPassword.value,
      });
      e.target.reset();
      toast(res.message, "success");
    } catch (err) { toast(err.message, "error"); }
  });

  main.querySelector("#settings-logout").addEventListener("click", async () => {
    await api.post("/api/auth/logout", {});
    setState({ user: null, unreadNotifications: 0, unreadMessages: 0 });
    toast("Signed out safely.");
    navigate("/");
  });
}
