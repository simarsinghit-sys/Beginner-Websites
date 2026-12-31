import { icon } from "../icons.js";

export function renderAbout(main) {
  main.innerHTML = `
    <div class="page-header">
      <div class="container">
        <div class="eyebrow">About SkillSwap</div>
        <h1>Making world-class learning accessible through peer exchange</h1>
        <p>Learn Something. Teach Something. Exchange Everything. SkillSwap replaces expensive paywalls with a modern barter economy for knowledge.</p>
      </div>
    </div>
    <div class="page-body">
      <div class="container">
        <div class="grid-2 mb-6" style="gap:28px">
          <div class="card card-pad">
            <h3>The Problem We Solve</h3>
            <p class="mt-3 text-sm" style="line-height:1.7">
              Quality education and personalized mentorship are often locked behind high subscriptions or steep hourly rates. At the same time, millions of skilled engineers, designers, marketers, writers, and creators want to pick up adjacent disciplines—but learn slowly from passive video playlists without feedback.
            </p>
          </div>
          <div class="card card-pad">
            <h3>How Our Barter Model Works</h3>
            <p class="mt-3 text-sm" style="line-height:1.7">
              Every member lists two things: <strong>Skills I Can Teach</strong> and <strong>Skills I Want to Learn</strong>. SkillSwap's matching engine pairs people with complementary strengths so both sides gain courses, practical reviews, and live 1:1 doubt-clearing sessions without money changing hands.
            </p>
          </div>
        </div>

        <div class="grid-3 mb-6">
          <div class="card card-pad">
            <span class="cat-icon mb-3">${icon("compass", 18)}</span>
            <h4>Our Mission</h4>
            <p class="text-sm mt-2">Turn every practitioner into both a generous teacher and a lifelong learner inside a high-trust community.</p>
          </div>
          <div class="card card-pad">
            <span class="cat-icon mb-3">${icon("globe", 18)}</span>
            <h4>Our Vision</h4>
            <p class="text-sm mt-2">A borderless ecosystem where curiosity and willingness to share unlock any career path regardless of budget.</p>
          </div>
          <div class="card card-pad">
            <span class="cat-icon mb-3">${icon("users", 18)}</span>
            <h4>Peer-to-Peer Benefits</h4>
            <p class="text-sm mt-2">Teaching reinforces mastery, mutual exchanges drive real accountability, and live Q&A accelerates understanding.</p>
          </div>
        </div>

        <div class="card card-pad" style="background:var(--brand-soft);border-color:var(--brand-border)">
          <h3>Community Guidelines & Trust</h3>
          <p class="text-sm mt-2" style="max-width:740px">
            SkillSwap thrives on mutual respect, punctual sessions, clear expectations, and honest reviews. Never exchange private financial credentials, always keep communication constructive, and report issues via <strong>hello@skillswap.org</strong>.
          </p>
          <div class="flex gap-3 mt-4 wrap">
            <a href="/register" class="btn btn-primary" data-link>Create your profile</a>
            <a href="/explore" class="btn btn-secondary" data-link>Browse courses</a>
          </div>
        </div>
      </div>
    </div>
  `;
}
