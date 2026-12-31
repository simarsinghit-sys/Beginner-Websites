import { api } from "../api.js";
import { icon } from "../icons.js";
import { CATEGORIES, state } from "../store.js";
import { esc, toast } from "../ui.js";

export async function renderCourseEditor(main, navigate, _query, params) {
  if (!state.user) return navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
  const isEdit = Boolean(params?.id);
  let course = {
    title: "",
    short_description: "",
    description: "",
    category: "Web Development",
    difficulty: "Beginner",
    duration_hours: 4,
    prerequisites: "",
    thumbnail_url: "",
    status: "published",
    is_exchangeable: true,
    learning_objectives: ["", ""],
    modules: [
      { title: "Module 1: Getting Started", description: "", lessons: [{ title: "Welcome & Overview", lesson_type: "video", duration_minutes: 10, content_url: "", summary: "" }] },
    ],
  };

  if (isEdit) {
    try {
      const res = await api.get(`/api/courses/${encodeURIComponent(params.id)}`);
      course = res.course;
      if (course.instructor?.id !== state.user.id) {
        toast("You can only edit your own courses.", "error");
        return navigate("/dashboard");
      }
      if (!course.learning_objectives.length) course.learning_objectives = [""];
    } catch (err) {
      toast(err.message, "error");
      return navigate("/dashboard");
    }
  }

  let modules = structuredClone(course.modules || []);
  let thumbnailUrl = course.thumbnail_url || "";

  const renderModules = () => {
    const wrap = main.querySelector("#modules-builder");
    wrap.innerHTML = modules.map((m, mi) => `
      <div class="module-card" style="margin-bottom:16px">
        <div class="module-head" style="gap:12px">
          <input class="input" data-mod-title="${mi}" value="${esc(m.title)}" placeholder="Module title" style="font-weight:600">
          <button type="button" class="btn btn-danger btn-sm" data-remove-mod="${mi}">${icon("trash", 14)}</button>
        </div>
        <div style="padding:14px 16px;display:flex;flex-direction:column;gap:10px">
          <input class="input" data-mod-desc="${mi}" value="${esc(m.description || "")}" placeholder="Short module summary (optional)">
          ${(m.lessons || []).map((l, li) => `
            <div style="display:grid;grid-template-columns:1.8fr 0.8fr 0.6fr auto;gap:8px;align-items:center;padding:10px;background:var(--bg);border:1px solid var(--border);border-radius:8px">
              <input class="input" data-les-title="${mi}:${li}" value="${esc(l.title)}" placeholder="Lesson title">
              <select class="select" data-les-type="${mi}:${li}">
                <option value="video" ${l.lesson_type === "video" ? "selected" : ""}>Video</option>
                <option value="pdf" ${l.lesson_type === "pdf" ? "selected" : ""}>PDF</option>
                <option value="article" ${l.lesson_type === "article" ? "selected" : ""}>Article</option>
                <option value="quiz" ${l.lesson_type === "quiz" ? "selected" : ""}>Quiz</option>
              </select>
              <input class="input" type="number" min="1" max="300" data-les-dur="${mi}:${li}" value="${esc(l.duration_minutes || 15)}" placeholder="Min">
              <button type="button" class="btn btn-ghost btn-icon" data-remove-les="${mi}:${li}" aria-label="Remove lesson">${icon("x", 15)}</button>
              <input class="input" style="grid-column:1/-1" data-les-url="${mi}:${li}" value="${esc(l.content_url || "")}" placeholder="Optional video/PDF URL (or upload PDF below)">
            </div>
          `).join("")}
          <div class="flex gap-2 wrap">
            <button type="button" class="btn btn-secondary btn-sm" data-add-les="${mi}">${icon("plus", 14)} Add Lesson</button>
            <label class="btn btn-ghost btn-sm" style="cursor:pointer">
              ${icon("upload", 14)} Upload PDF Resource
              <input type="file" accept="application/pdf" data-upload-pdf="${mi}" class="sr-only">
            </label>
          </div>
        </div>
      </div>
    `).join("");

    wrap.querySelectorAll("[data-mod-title]").forEach((el) => el.addEventListener("input", () => { modules[+el.dataset.modTitle].title = el.value; }));
    wrap.querySelectorAll("[data-mod-desc]").forEach((el) => el.addEventListener("input", () => { modules[+el.dataset.modDesc].description = el.value; }));
    wrap.querySelectorAll("[data-remove-mod]").forEach((el) => el.addEventListener("click", () => { modules.splice(+el.dataset.removeMod, 1); renderModules(); }));
    wrap.querySelectorAll("[data-add-les]").forEach((el) => el.addEventListener("click", () => {
      modules[+el.dataset.addLes].lessons.push({ title: "", lesson_type: "video", duration_minutes: 15, content_url: "", summary: "" });
      renderModules();
    }));
    wrap.querySelectorAll("[data-les-title]").forEach((el) => el.addEventListener("input", () => { const [mi, li] = el.dataset.lesTitle.split(":").map(Number); modules[mi].lessons[li].title = el.value; }));
    wrap.querySelectorAll("[data-les-type]").forEach((el) => el.addEventListener("change", () => { const [mi, li] = el.dataset.lesType.split(":").map(Number); modules[mi].lessons[li].lesson_type = el.value; }));
    wrap.querySelectorAll("[data-les-dur]").forEach((el) => el.addEventListener("input", () => { const [mi, li] = el.dataset.lesDur.split(":").map(Number); modules[mi].lessons[li].duration_minutes = Number(el.value) || 15; }));
    wrap.querySelectorAll("[data-les-url]").forEach((el) => el.addEventListener("input", () => { const [mi, li] = el.dataset.lesUrl.split(":").map(Number); modules[mi].lessons[li].content_url = el.value; }));
    wrap.querySelectorAll("[data-remove-les]").forEach((el) => el.addEventListener("click", () => { const [mi, li] = el.dataset.removeLes.split(":").map(Number); modules[mi].lessons.splice(li, 1); renderModules(); }));
    wrap.querySelectorAll("[data-upload-pdf]").forEach((el) => el.addEventListener("change", async () => {
      const file = el.files?.[0];
      if (!file) return;
      try {
        const res = await api.upload(file);
        modules[+el.dataset.uploadPdf].lessons.push({
          title: file.name.replace(/\.pdf$/i, ""),
          lesson_type: "pdf",
          duration_minutes: 10,
          content_url: res.url,
          resource_name: file.name,
          summary: "Uploaded PDF resource",
        });
        toast("PDF attached to module!", "success");
        renderModules();
      } catch (err) { toast(err.message, "error"); }
    }));
  };

  main.innerHTML = `
    <div class="page-header">
      <div class="container flex items-center justify-between wrap gap-3">
        <div>
          <div class="eyebrow">Instructor Studio</div>
          <h1>${isEdit ? "Edit Course" : "Create a New Course"}</h1>
          <p>Share your expertise with structured modules, video lessons, and PDF resources. Publish to appear in Explore Courses.</p>
        </div>
        ${isEdit ? `<button type="button" id="delete-course-btn" class="btn btn-danger">${icon("trash", 15)} Delete Course</button>` : ""}
      </div>
    </div>

    <div class="page-body">
      <div class="container" style="max-width:880px">
        <div id="ce-feedback"></div>
        <form id="course-form">
          <div class="card card-pad mb-6">
            <h3 class="mb-4">Basic Details</h3>
            <div class="field">
              <label>Course Title</label>
              <input name="title" class="input" value="${esc(course.title)}" placeholder="e.g. Responsive CSS Grid & Modern Layouts" required>
            </div>
            <div class="field">
              <label>Short Summary (shown on course cards)</label>
              <input name="shortDescription" class="input" value="${esc(course.short_description)}" placeholder="One crisp sentence explaining what learners will build">
            </div>
            <div class="field">
              <label>Full Description</label>
              <textarea name="description" class="textarea" style="min-height:130px" placeholder="Outline what makes your course valuable, how sessions work, and who it's for..." required>${esc(course.description)}</textarea>
            </div>
            <div class="form-grid">
              <div class="field">
                <label>Category</label>
                <select name="category" class="select">
                  ${CATEGORIES.map((c) => `<option value="${esc(c)}" ${c === course.category ? "selected" : ""}>${esc(c)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label>Difficulty Level</label>
                <select name="difficulty" class="select">
                  ${["Beginner", "Intermediate", "Advanced"].map((d) => `<option value="${d}" ${d === course.difficulty ? "selected" : ""}>${d}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label>Estimated Duration (hours)</label>
                <input name="durationHours" type="number" step="0.5" min="0.5" max="200" class="input" value="${esc(course.duration_hours)}">
              </div>
              <div class="field">
                <label>Course Thumbnail (optional upload)</label>
                <div class="flex items-center gap-2">
                  <input id="ce-thumb" type="file" accept="image/png,image/jpeg,image/webp" class="input" style="padding:7px">
                  <span id="ce-thumb-status" class="text-xs text-muted">${thumbnailUrl ? "Set" : ""}</span>
                </div>
              </div>
            </div>
            <div class="field">
              <label>Prerequisites</label>
              <input name="prerequisites" class="input" value="${esc(course.prerequisites)}" placeholder="e.g. Basic HTML familiarity, or None">
            </div>
            <div class="field">
              <label>Learning Objectives (one per line)</label>
              <textarea name="objectives" class="textarea" placeholder="Master Flexbox and CSS Grid&#10;Build accessible responsive components">${esc((course.learning_objectives || []).join("\n"))}</textarea>
            </div>
            <label class="flex items-center gap-2 text-sm" style="cursor:pointer">
              <input type="checkbox" name="isExchangeable" ${course.is_exchangeable !== false ? "checked" : ""}>
              Allow learners to request this course via Skill Exchange
            </label>
          </div>

          <div class="card card-pad mb-6">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h3>Curriculum Builder</h3>
                <p class="text-xs text-muted">Organize modules, video lessons, articles, quizzes, and PDF downloads.</p>
              </div>
              <button type="button" id="add-mod-btn" class="btn btn-secondary btn-sm">${icon("plus", 14)} Add Module</button>
            </div>
            <div id="modules-builder"></div>
          </div>

          <div class="flex items-center justify-between wrap gap-3">
            <a href="/dashboard" class="btn btn-ghost" data-link>Cancel</a>
            <div class="flex gap-3">
              <button type="button" id="save-draft-btn" class="btn btn-secondary btn-lg">Save as Draft</button>
              <button type="submit" id="publish-btn" class="btn btn-primary btn-lg">Publish Course</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  `;

  renderModules();

  main.querySelector("#add-mod-btn").addEventListener("click", () => {
    modules.push({ title: `Module ${modules.length + 1}`, description: "", lessons: [] });
    renderModules();
  });

  main.querySelector("#ce-thumb").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const status = main.querySelector("#ce-thumb-status");
    status.textContent = "Uploading…";
    try {
      const res = await api.upload(file);
      thumbnailUrl = res.url;
      status.textContent = "Uploaded";
    } catch (err) {
      status.textContent = "";
      toast(err.message, "error");
    }
  });

  const submit = async (status) => {
    const form = main.querySelector("#course-form");
    const fb = main.querySelector("#ce-feedback");
    fb.innerHTML = "";
    const payload = {
      title: form.title.value.trim(),
      short_description: form.shortDescription.value.trim(),
      description: form.description.value.trim(),
      category: form.category.value,
      difficulty: form.difficulty.value,
      duration_hours: Number(form.durationHours.value) || 4,
      prerequisites: form.prerequisites.value.trim(),
      thumbnail_url: thumbnailUrl,
      status,
      is_exchangeable: form.isExchangeable.checked,
      learning_objectives: form.objectives.value.split("\n").map((s) => s.trim()).filter(Boolean),
      modules,
    };
    try {
      const res = isEdit
        ? await api.put(`/api/courses/${course.id}`, payload)
        : await api.post("/api/courses", payload);
      toast(status === "published" ? "Course published!" : "Draft saved!", "success");
      navigate(`/courses/${res.course.slug || res.course.id}`);
    } catch (err) {
      fb.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  main.querySelector("#course-form").addEventListener("submit", (e) => { e.preventDefault(); submit("published"); });
  main.querySelector("#save-draft-btn").addEventListener("click", () => submit("draft"));

  main.querySelector("#delete-course-btn")?.addEventListener("click", async () => {
    if (!confirm("Delete this course permanently?")) return;
    try {
      await api.del(`/api/courses/${course.id}`);
      toast("Course deleted.", "success");
      navigate("/dashboard");
    } catch (err) { toast(err.message, "error"); }
  });
}
