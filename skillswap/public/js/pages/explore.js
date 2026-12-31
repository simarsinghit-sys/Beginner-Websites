import { api } from "../api.js";
import { icon } from "../icons.js";
import { CATEGORIES } from "../store.js";
import { courseCardHtml, emptyStateHtml, esc } from "../ui.js";

export async function renderExplore(main, _navigate, query) {
  const initialCat = query.get("category") || "All";
  const initialQ = query.get("q") || "";

  main.innerHTML = `
    <div class="page-header">
      <div class="container flex items-center justify-between wrap gap-4">
        <div>
          <div class="eyebrow">Explore Courses</div>
          <h1>Discover community-crafted courses</h1>
          <p>Search by topic, filter by level or duration, and unlock courses directly through skill exchanges.</p>
        </div>
        <a href="/courses/new" class="btn btn-primary" data-link>${icon("plus", 16)} Create Course</a>
      </div>
    </div>

    <div class="page-body">
      <div class="container">
        <div class="filter-bar">
          <div class="input-icon-wrap search-slot">
            <span class="lead-icon">${icon("search", 16)}</span>
            <input id="exp-search" type="search" class="input" placeholder="Search courses, topics, or instructors..." value="${esc(initialQ)}">
          </div>
          <select id="exp-cat" class="select" aria-label="Filter by category">
            <option value="All">All Categories</option>
            ${CATEGORIES.map((c) => `<option value="${esc(c)}" ${c === initialCat ? "selected" : ""}>${esc(c)}</option>`).join("")}
          </select>
          <select id="exp-diff" class="select" aria-label="Filter by difficulty">
            <option value="All">Any Level</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <select id="exp-dur" class="select" aria-label="Filter by duration">
            <option value="">Any Duration</option>
            <option value="short">Under 4 hrs</option>
            <option value="medium">4 – 8 hrs</option>
            <option value="long">8+ hrs</option>
          </select>
          <select id="exp-rating" class="select" aria-label="Filter by rating">
            <option value="0">Any Rating</option>
            <option value="4.5">4.5★ & up</option>
            <option value="4.8">4.8★ & up</option>
          </select>
          <select id="exp-sort" class="select" aria-label="Sort courses">
            <option value="popular">Most Popular</option>
            <option value="newest">Newest</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>

        <div class="flex items-center justify-between mb-4">
          <span id="exp-count" class="text-sm text-muted">Loading courses…</span>
          <button type="button" id="exp-reset" class="btn-link text-sm" style="display:none">Clear filters</button>
        </div>

        <div class="grid-3" id="exp-grid">
          <div class="skeleton" style="height:310px"></div>
          <div class="skeleton" style="height:310px"></div>
          <div class="skeleton" style="height:310px"></div>
        </div>
      </div>
    </div>
  `;

  const searchEl = main.querySelector("#exp-search");
  const catEl = main.querySelector("#exp-cat");
  const diffEl = main.querySelector("#exp-diff");
  const durEl = main.querySelector("#exp-dur");
  const ratingEl = main.querySelector("#exp-rating");
  const sortEl = main.querySelector("#exp-sort");
  const grid = main.querySelector("#exp-grid");
  const countEl = main.querySelector("#exp-count");
  const resetBtn = main.querySelector("#exp-reset");

  let timer;
  const load = async () => {
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set("q", searchEl.value.trim());
    if (catEl.value !== "All") params.set("category", catEl.value);
    if (diffEl.value !== "All") params.set("difficulty", diffEl.value);
    if (durEl.value) params.set("duration", durEl.value);
    if (Number(ratingEl.value) > 0) params.set("minRating", ratingEl.value);
    params.set("sort", sortEl.value);

    const hasFilters = searchEl.value.trim() || catEl.value !== "All" || diffEl.value !== "All" || durEl.value || Number(ratingEl.value) > 0;
    resetBtn.style.display = hasFilters ? "inline-flex" : "none";

    try {
      const { courses } = await api.get(`/api/courses?${params.toString()}`);
      countEl.textContent = `${courses.length} course${courses.length === 1 ? "" : "s"} found`;
      grid.innerHTML = courses.length
        ? courses.map(courseCardHtml).join("")
        : `<div style="grid-column:1/-1">${emptyStateHtml({
            iconName: "search",
            title: "No matching courses yet",
            body: "Try broadening your filters or publish the first course in this topic to help other learners.",
            ctaHtml: `<a href="/courses/new" class="btn btn-primary" data-link>Publish a Course</a>`,
          })}</div>`;
    } catch (err) {
      grid.innerHTML = `<div class="form-error" style="grid-column:1/-1">${esc(err.message)}</div>`;
    }
  };

  [catEl, diffEl, durEl, ratingEl, sortEl].forEach((el) => el.addEventListener("change", load));
  searchEl.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(load, 220);
  });
  resetBtn.addEventListener("click", () => {
    searchEl.value = "";
    catEl.value = "All";
    diffEl.value = "All";
    durEl.value = "";
    ratingEl.value = "0";
    sortEl.value = "popular";
    load();
  });

  await load();
}
