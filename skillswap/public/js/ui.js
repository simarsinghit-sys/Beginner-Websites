import { icon } from "./icons.js";

export function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function initials(name) {
  const parts = String(name || "U").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase();
}

export function avatarHtml(user, sizeClass = "") {
  const url = user?.avatar_url || user?.reviewer_avatar || "";
  const name = user?.full_name || user?.reviewer_name || "Member";
  if (url) {
    return `<span class="avatar ${sizeClass}"><img src="${esc(url)}" alt="${esc(name)}"></span>`;
  }
  return `<span class="avatar ${sizeClass}" aria-hidden="true">${esc(initials(name))}</span>`;
}

export function formatDate(dateStr) {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return esc(dateStr);
  }
}

export function toast(message, type = "default") {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `${type === "success" ? icon("check", 16) : type === "error" ? icon("x", 16) : icon("sparkles", 16)}<span>${esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "all 220ms ease";
    setTimeout(() => el.remove(), 240);
  }, 3400);
}

export function openModal({ title, bodyHtml, onMount, maxWidth = 540 }) {
  const root = document.getElementById("modal-root");
  if (!root) return () => {};
  const close = () => {
    root.innerHTML = "";
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);

  root.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-dialog" style="max-width:${maxWidth}px">
        <div class="modal-head">
          <h3>${esc(title)}</h3>
          <button type="button" class="btn btn-ghost btn-icon" data-close-modal aria-label="Close modal">${icon("x", 18)}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    </div>
  `;
  root.querySelector(".modal-backdrop").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) close();
  });
  root.querySelector("[data-close-modal]").addEventListener("click", close);
  if (onMount) onMount(root.querySelector(".modal-body"), close);
  return close;
}

export function statusBadge(status) {
  const map = {
    pending: ["badge-accent", "Pending"],
    requested: ["badge-accent", "Requested"],
    accepted: ["badge-info", "Accepted"],
    confirmed: ["badge-success", "Confirmed"],
    in_progress: ["badge-brand", "In Progress"],
    completed: ["badge-success", "Completed"],
    rejected: ["badge-danger", "Rejected"],
    cancelled: ["", "Cancelled"],
    published: ["badge-success", "Published"],
    draft: ["badge-accent", "Draft"],
  };
  const [cls, label] = map[status] || ["", status || "Unknown"];
  return `<span class="badge ${cls}">${esc(label)}</span>`;
}

export function courseCardHtml(c) {
  const rating = Number(c.rating_avg || 0);
  const thumb = c.thumbnail_url || "/assets/thumb-web-dev.jpg";
  return `
    <article class="course-card" data-nav="/courses/${esc(c.slug || c.id)}" tabindex="0">
      <img class="course-thumb" src="${esc(thumb)}" alt="${esc(c.title)}" loading="lazy">
      <div class="course-body">
        <div class="flex items-center justify-between gap-2">
          <span class="badge badge-brand">${esc(c.category)}</span>
          ${c.is_exchangeable ? `<span class="badge badge-accent">${icon("swap", 11)} Exchangeable</span>` : ""}
        </div>
        <h3 class="course-title">${esc(c.title)}</h3>
        <p class="course-desc">${esc(c.short_description || c.description || "")}</p>
        <div class="flex items-center justify-between text-xs text-muted mb-3">
          <span>${esc(c.instructor_name || "Community Mentor")}</span>
          <span class="flex items-center gap-2" style="color:var(--accent);font-weight:600">
            ${rating > 0 ? `${icon("star", 13)} ${rating.toFixed(1)}` : "New"}
          </span>
        </div>
        <div class="course-meta">
          <span>${esc(c.difficulty)}</span>
          <span class="flex items-center gap-2">${icon("clock", 13)} ${esc(c.duration_hours)}h</span>
        </div>
      </div>
    </article>
  `;
}

export function emptyStateHtml({ iconName = "compass", title, body, ctaHtml = "" }) {
  return `
    <div class="empty-state">
      <div class="empty-icon">${icon(iconName, 22)}</div>
      <h3>${esc(title)}</h3>
      <p>${esc(body)}</p>
      ${ctaHtml}
    </div>
  `;
}
