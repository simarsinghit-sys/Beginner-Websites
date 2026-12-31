import { api } from "./api.js";
import { icon } from "./icons.js";
import { setState, state, subscribe } from "./store.js";
import { avatarHtml, esc, toast } from "./ui.js";
import { renderLanding } from "./pages/landing.js";
import { renderForgotPassword, renderLogin, renderRegister } from "./pages/auth.js";
import { renderAbout } from "./pages/about.js";
import { renderExplore } from "./pages/explore.js";
import { renderCourseDetail } from "./pages/courseDetail.js";
import { renderCourseEditor } from "./pages/courseEditor.js";
import { renderMarketplace } from "./pages/marketplace.js";
import { renderRoadmapDetail, renderRoadmaps } from "./pages/roadmaps.js";
import { renderSessions } from "./pages/sessions.js";
import { renderDashboard, renderMyCourses } from "./pages/dashboard.js";
import { renderMessages } from "./pages/messages.js";
import { renderProfile, renderSettings } from "./pages/profile.js";

const headerEl = document.getElementById("site-header");
const mainEl = document.getElementById("site-main");
const footerEl = document.getElementById("site-footer");

const ROUTES = [
  { pattern: /^\/$/, handler: renderLanding },
  { pattern: /^\/about$/, handler: renderAbout },
  { pattern: /^\/login$/, handler: renderLogin },
  { pattern: /^\/register$/, handler: renderRegister },
  { pattern: /^\/forgot-password$/, handler: renderForgotPassword },
  { pattern: /^\/explore$/, handler: renderExplore },
  { pattern: /^\/courses\/new$/, handler: renderCourseEditor },
  { pattern: /^\/courses\/([^/]+)\/edit$/, keys: ["id"], handler: renderCourseEditor },
  { pattern: /^\/courses\/([^/]+)$/, keys: ["id"], handler: renderCourseDetail },
  { pattern: /^\/marketplace$/, handler: renderMarketplace },
  { pattern: /^\/roadmaps$/, handler: renderRoadmaps },
  { pattern: /^\/roadmaps\/([^/]+)$/, keys: ["id"], handler: renderRoadmapDetail },
  { pattern: /^\/sessions$/, handler: renderSessions },
  { pattern: /^\/dashboard$/, handler: renderDashboard },
  { pattern: /^\/my-courses$/, handler: renderMyCourses },
  { pattern: /^\/messages$/, handler: renderMessages },
  { pattern: /^\/profile$/, handler: renderProfile },
  { pattern: /^\/users\/([^/]+)$/, keys: ["id"], handler: renderProfile },
  { pattern: /^\/settings$/, handler: renderSettings },
];

function renderHeader() {
  const path = location.pathname;
  const active = (href) => (href === "/" ? path === "/" : path.startsWith(href));
  const navLinks = [
    ["Home", "/"],
    ["Explore Courses", "/explore"],
    ["Skill Exchange", "/marketplace"],
    ["Roadmaps", "/roadmaps"],
    ["About", "/about"],
  ];

  headerEl.innerHTML = `
    <nav class="navbar" aria-label="Main navigation">
      <div class="container navbar-inner">
        <a href="/" class="brand-logo" data-link>
          <span class="brand-mark">${icon("swap", 18)}</span>
          SkillSwap
        </a>
        <div class="nav-links">
          ${navLinks.map(([label, href]) => `<a href="${href}" class="nav-link ${active(href) ? "active" : ""}" data-link>${label}</a>`).join("")}
        </div>
        <div class="nav-actions">
          ${state.user ? `
            <a href="/messages" class="btn btn-ghost btn-icon nav-notif-btn desktop-only" data-link aria-label="Messages">
              ${icon("message", 18)}
              ${state.unreadMessages ? `<span class="notif-dot">${state.unreadMessages}</span>` : ""}
            </a>
            <a href="/dashboard" class="btn btn-secondary btn-sm desktop-only" data-link>
              ${avatarHtml(state.user, "avatar-sm")} Dashboard
            </a>
            <button type="button" id="nav-logout-btn" class="btn btn-ghost btn-icon desktop-only" title="Sign out" aria-label="Sign out">
              ${icon("logout", 17)}
            </button>
          ` : `
            <a href="/login" class="btn btn-ghost desktop-only" data-link>Login</a>
            <a href="/register" class="btn btn-primary desktop-only" data-link>Get Started</a>
          `}
          <button type="button" id="mobile-menu-btn" class="mobile-toggle" aria-label="Toggle menu">
            ${icon(state.mobileMenuOpen ? "x" : "menu", 19)}
          </button>
        </div>
      </div>
    </nav>
    <div class="mobile-menu ${state.mobileMenuOpen ? "open" : ""}" id="mobile-menu">
      ${navLinks.map(([label, href]) => `<a href="${href}" class="nav-link ${active(href) ? "active" : ""}" data-link>${label}</a>`).join("")}
      <hr style="border:none;border-top:1px solid var(--border);margin:8px 0">
      ${state.user ? `
        <a href="/dashboard" class="nav-link" data-link>Dashboard</a>
        <a href="/sessions" class="nav-link" data-link>Doubt Sessions</a>
        <a href="/messages" class="nav-link" data-link>Messages</a>
        <a href="/profile" class="nav-link" data-link>My Profile</a>
        <button type="button" id="mobile-logout-btn" class="btn btn-danger btn-sm mt-2">Sign out</button>
      ` : `
        <a href="/login" class="btn btn-secondary" data-link>Login</a>
        <a href="/register" class="btn btn-primary" data-link>Get Started</a>
      `}
    </div>
  `;

  headerEl.querySelector("#mobile-menu-btn")?.addEventListener("click", () => {
    setState({ mobileMenuOpen: !state.mobileMenuOpen });
  });
  const doLogout = async () => {
    await api.post("/api/auth/logout", {});
    setState({ user: null, unreadNotifications: 0, unreadMessages: 0, mobileMenuOpen: false });
    toast("Signed out.");
    navigate("/");
  };
  headerEl.querySelector("#nav-logout-btn")?.addEventListener("click", doLogout);
  headerEl.querySelector("#mobile-logout-btn")?.addEventListener("click", doLogout);
}

function renderFooter() {
  footerEl.innerHTML = `
    <div class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand-logo" style="color:#fff">
              <span class="brand-mark">${icon("swap", 18)}</span>
              SkillSwap
            </div>
            <p class="text-sm mt-3" style="color:#9ca3af;max-width:320px">
              Learn Something. Teach Something. Exchange Everything. A peer-to-peer knowledge-sharing platform built on reciprocity and craft.
            </p>
          </div>
          <div class="footer-col">
            <h4>Platform</h4>
            <a href="/explore" data-link>Explore Courses</a>
            <a href="/marketplace" data-link>Skill Exchange</a>
            <a href="/roadmaps" data-link>Learning Roadmaps</a>
            <a href="/sessions" data-link>1:1 Doubt Sessions</a>
          </div>
          <div class="footer-col">
            <h4>Company</h4>
            <a href="/about" data-link>About SkillSwap</a>
            <a href="/about" data-link>Contact Us</a>
            <a href="/about" data-link>Privacy Policy</a>
            <a href="/about" data-link>Terms & Conditions</a>
          </div>
          <div class="footer-col">
            <h4>Community</h4>
            <a href="/register" data-link>Become a Mentor</a>
            <a href="/courses/new" data-link>Publish a Course</a>
            <a href="/explore?category=Web+Development" data-link>Web Development</a>
            <a href="/explore?category=Cybersecurity" data-link>Cybersecurity</a>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© 2026 SkillSwap. All rights reserved.</span>
          <div class="flex gap-4">
            <a href="/about" data-link>Twitter / X</a>
            <a href="/about" data-link>GitHub</a>
            <a href="/about" data-link>LinkedIn</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function navigate(rawPath, replace = false) {
  const url = new URL(rawPath, location.origin);
  if (replace) history.replaceState({}, "", url.pathname + url.search + url.hash);
  else history.pushState({}, "", url.pathname + url.search + url.hash);
  if (state.mobileMenuOpen) state.mobileMenuOpen = false;
  handleRoute();
  if (!url.hash) window.scrollTo({ top: 0, behavior: "instant" });
}

function handleRoute() {
  const pathname = location.pathname.length > 1 ? location.pathname.replace(/\/+$/, "") : "/";
  const query = new URLSearchParams(location.search);
  renderHeader();

  for (const r of ROUTES) {
    const m = pathname.match(r.pattern);
    if (!m) continue;
    const params = {};
    (r.keys || []).forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    r.handler(mainEl, navigate, query, params);
    return;
  }

  mainEl.innerHTML = `
    <div class="container section" style="text-align:center">
      <h1>Page not found</h1>
      <p class="mt-3 mb-6">The page you're looking for doesn't exist or may have moved.</p>
      <a href="/" class="btn btn-primary" data-link>Back to Home</a>
    </div>
  `;
}

// Intercept SPA links & clickable cards
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-link]");
  if (link) {
    const href = link.getAttribute("href");
    if (href && href.startsWith("/") && !href.startsWith("//") && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      navigate(href);
    }
    return;
  }
  const navCard = e.target.closest("[data-nav]");
  if (navCard && !e.target.closest("a, button")) {
    navigate(navCard.dataset.nav);
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && document.activeElement?.matches("[data-nav]")) {
    navigate(document.activeElement.dataset.nav);
  }
});

window.addEventListener("popstate", handleRoute);
subscribe(() => renderHeader());

async function boot() {
  renderFooter();
  try {
    const me = await api.get("/api/auth/me");
    setState({
      user: me.user || null,
      authChecked: true,
      unreadNotifications: me.unreadNotifications || 0,
      unreadMessages: me.unreadMessages || 0,
    });
  } catch {
    setState({ user: null, authChecked: true });
  }
  handleRoute();
}

boot();
