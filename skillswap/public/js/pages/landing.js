import { api } from "../api.js";
import { icon } from "../icons.js";
import { avatarHtml, courseCardHtml, esc } from "../ui.js";

const POPULAR_CATEGORIES = [
  { name: "Programming", icon: "terminal" },
  { name: "Web Development", icon: "code" },
  { name: "Cybersecurity", icon: "shield" },
  { name: "Data Science", icon: "chart" },
  { name: "Graphic Design", icon: "layers" },
  { name: "Digital Marketing", icon: "trending" },
  { name: "Business", icon: "briefcase" },
  { name: "Communication", icon: "mic" },
  { name: "Photography", icon: "camera" },
];

export async function renderLanding(main, navigate) {
  main.innerHTML = `
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <div class="hero-pill">
            <span class="dot"></span>
            Peer-to-peer learning ecosystem · Zero tuition required
          </div>
          <h1>Your Skills Are Worth More Than Money.</h1>
          <p class="hero-sub">
            Discover a new way to learn. Exchange your knowledge, teach what you know, and unlock skills from people around the world.
          </p>
          <div class="hero-ctas">
            <a href="/explore" class="btn btn-primary btn-lg" data-link>
              Explore Skills ${icon("arrowRight", 17)}
            </a>
            <a href="/courses/new" class="btn btn-secondary btn-lg" data-link>
              Start Teaching
            </a>
          </div>
          <div class="hero-metrics" id="hero-metrics">
            <div class="hero-metric"><strong>6+</strong><span>Active mentors</span></div>
            <div class="hero-metric"><strong>9+</strong><span>Published courses</span></div>
            <div class="hero-metric"><strong>6</strong><span>Learning roadmaps</span></div>
            <div class="hero-metric"><strong>100%</strong><span>Barter-powered</span></div>
          </div>
        </div>

        <div class="hero-stage" aria-label="Skill exchange preview">
          <div class="hero-card">
            <div class="flex items-center justify-between">
              <span class="badge badge-brand">${icon("sparkles", 12)} 96% Mutual Match</span>
              <span class="text-xs text-muted">Active Barter Exchange</span>
            </div>
            <div class="match-diagram">
              <div class="match-person">
                <div class="flex items-center gap-2 mb-3">
                  <span class="avatar avatar-sm">MP</span>
                  <div>
                    <div class="text-sm font-semibold">Maya Patel</div>
                    <div class="text-xs text-muted">Toronto</div>
                  </div>
                </div>
                <div class="text-xs text-muted">Teaches</div>
                <div class="mt-2"><span class="skill-chip teach">JavaScript & React</span></div>
              </div>
              <div class="match-swap-icon">${icon("swap", 18)}</div>
              <div class="match-person">
                <div class="flex items-center gap-2 mb-3">
                  <span class="avatar avatar-sm" style="background:var(--accent-soft);color:var(--accent)">LO</span>
                  <div>
                    <div class="text-sm font-semibold">Liam O'Connor</div>
                    <div class="text-xs text-muted">Dublin</div>
                  </div>
                </div>
                <div class="text-xs text-muted">Teaches</div>
                <div class="mt-2"><span class="skill-chip learn">UI/UX & Figma</span></div>
              </div>
            </div>
            <div class="flex items-center justify-between text-xs text-muted">
              <span>Status: <strong style="color:var(--brand)">In Progress</strong></span>
              <span>$0 exchanged · Pure knowledge</span>
            </div>
          </div>

          <div class="hero-mini-row">
            <div class="hero-mini">
              <div class="flex items-center justify-between mb-3">
                <span class="text-xs font-semibold text-muted">Full Stack Roadmap</span>
                <span class="text-xs font-semibold" style="color:var(--brand)">4 of 13</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:32%"></div></div>
              <div class="text-xs text-muted mt-2">Next: Responsive Design Systems</div>
            </div>
            <div class="hero-mini">
              <div class="flex items-center gap-2 text-xs font-semibold" style="color:var(--brand)">
                ${icon("calendar", 14)} 1:1 Doubt Session
              </div>
              <div class="text-sm font-semibold mt-2">Figma Auto-Layout Review</div>
              <div class="text-xs text-muted">Confirmed · 45 min with Liam</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head centered">
          <div class="eyebrow">How It Works</div>
          <h2>A fair, simple way to trade expertise</h2>
          <p>Learn Something. Teach Something. Exchange Everything. Three steps to turn what you already know into what you want to master next.</p>
        </div>
        <div class="grid-3">
          <div class="card step-card">
            <div class="step-num">01</div>
            <h3>Share</h3>
            <p class="mt-2 text-sm">List the skills you can teach, publish a structured course, or offer 1:1 doubt-clearing mentorship in your area of expertise.</p>
          </div>
          <div class="card step-card">
            <div class="step-num">02</div>
            <h3>Discover</h3>
            <p class="mt-2 text-sm">Browse peer-created courses and let our smart matcher surface members who teach what you want to learn — and want what you know.</p>
          </div>
          <div class="card step-card">
            <div class="step-num">03</div>
            <h3>Exchange</h3>
            <p class="mt-2 text-sm">Send an exchange request, coordinate lessons directly in SkillSwap, schedule doubt sessions, and grow together without tuition fees.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section section-subtle">
      <div class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">Featured Courses</div>
            <h2>Learn directly from practitioners</h2>
            <p>High-signal, community-crafted courses available through skill exchange.</p>
          </div>
          <a href="/explore" class="btn btn-secondary" data-link>Browse all courses ${icon("arrowRight", 15)}</a>
        </div>
        <div class="grid-3" id="landing-courses">
          <div class="skeleton" style="height:310px"></div>
          <div class="skeleton" style="height:310px"></div>
          <div class="skeleton" style="height:310px"></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">Skill Categories</div>
            <h2>Popular areas to explore & teach</h2>
          </div>
          <a href="/explore" class="btn-link" data-link>View all categories ${icon("arrowRight", 15)}</a>
        </div>
        <div class="grid-3">
          ${POPULAR_CATEGORIES.map((c) => `
            <a href="/explore?category=${encodeURIComponent(c.name)}" class="cat-tile" data-link>
              <span class="cat-icon">${icon(c.icon, 18)}</span>
              <span>${esc(c.name)}</span>
            </a>
          `).join("")}
        </div>
      </div>
    </section>

    <section class="section section-subtle">
      <div class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">Skill Exchange Marketplace</div>
            <h2>Members ready to swap right now</h2>
            <p>Real bidirectional matches identified across the SkillSwap community.</p>
          </div>
          <a href="/marketplace" class="btn btn-primary" data-link>Open Marketplace ${icon("arrowRight", 15)}</a>
        </div>
        <div class="grid-3" id="landing-matches">
          <div class="skeleton" style="height:210px"></div>
          <div class="skeleton" style="height:210px"></div>
          <div class="skeleton" style="height:210px"></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">Learning Roadmaps</div>
            <h2>Follow structured paths to mastery</h2>
            <p>Step-by-step curricula linked to peer courses and progress tracking.</p>
          </div>
          <a href="/roadmaps" class="btn btn-secondary" data-link>Explore all roadmaps ${icon("arrowRight", 15)}</a>
        </div>
        <div class="grid-3" id="landing-roadmaps">
          <div class="skeleton" style="height:175px"></div>
          <div class="skeleton" style="height:175px"></div>
          <div class="skeleton" style="height:175px"></div>
        </div>
      </div>
    </section>

    <section class="section section-subtle">
      <div class="container">
        <div class="grid-2" style="align-items:center;gap:48px">
          <div>
            <div class="eyebrow">Community & Mentorship</div>
            <h2>Built on generosity, accountability, and real craft</h2>
            <p class="mt-3" style="font-size:1.02rem;line-height:1.65">
              SkillSwap replaces paywalls with reciprocal curiosity. Engineers learn design systems from product designers. Marketers automate workflows with Python mentors. Every member is both a teacher and a student.
            </p>
            <div class="flex gap-3 mt-6 wrap">
              <a href="/register" class="btn btn-primary" data-link>Join the community</a>
              <a href="/about" class="btn btn-secondary" data-link>Read our mission</a>
            </div>
          </div>
          <div class="grid-2">
            <div class="card card-pad">
              <div class="stat-value">1:1</div>
              <div class="stat-label mt-2">Doubt-clearing sessions scheduled directly with mentors</div>
            </div>
            <div class="card card-pad">
              <div class="stat-value">$0</div>
              <div class="stat-label mt-2">Tuition fees required to exchange core skills</div>
            </div>
            <div class="card card-pad">
              <div class="stat-value">2-way</div>
              <div class="stat-label mt-2">Smart matching between teaching and learning profiles</div>
            </div>
            <div class="card card-pad">
              <div class="stat-value">100%</div>
              <div class="stat-label mt-2">Persistent progress tracking on courses & roadmaps</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head centered">
          <div class="eyebrow">Testimonials</div>
          <h2>What our peer learners are saying</h2>
        </div>
        <div class="grid-3">
          <div class="card quote-card">
            <div style="color:var(--accent)">${"★".repeat(5)}</div>
            <p>"I taught React fundamentals for four weeks and learned Figma design systems in return. Both my frontend architecture and visual eye improved faster than any passive video course."</p>
            <div class="flex items-center gap-3">
              <span class="avatar avatar-sm">MP</span>
              <div><div class="text-sm font-semibold">Maya Patel</div><div class="text-xs text-muted">Senior Frontend Engineer</div></div>
            </div>
          </div>
          <div class="card quote-card">
            <div style="color:var(--accent)">${"★".repeat(5)}</div>
            <p>"Trading OWASP security walkthroughs for hands-on Pandas coaching felt remarkably fair and motivating. Knowing someone depends on your session keeps you consistent."</p>
            <div class="flex items-center gap-3">
              <span class="avatar avatar-sm">AM</span>
              <div><div class="text-sm font-semibold">Arjun Mehta</div><div class="text-xs text-muted">Security Engineer</div></div>
            </div>
          </div>
          <div class="card quote-card">
            <div style="color:var(--accent)">${"★".repeat(5)}</div>
            <p>"The structured roadmaps plus 1:1 doubt sessions solved the hardest part of self-learning: knowing what to tackle next and getting unstuck in twenty minutes."</p>
            <div class="flex items-center gap-3">
              <span class="avatar avatar-sm">CD</span>
              <div><div class="text-sm font-semibold">Claire Dubois</div><div class="text-xs text-muted">Product Strategist</div></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:16px">
      <div class="container">
        <div class="card card-pad" style="background:#0e1e1d;color:#fff;padding:52px 40px;text-align:center;border-color:#134e4a">
          <h2 style="color:#fff;font-size:clamp(1.6rem,3vw,2.25rem)">Ready to unlock your next skill?</h2>
          <p style="color:#b5cfc9;max-width:520px;margin:12px auto 26px">Create your profile in under two minutes, list what you can teach and want to learn, and connect with your first exchange partner.</p>
          <div class="flex justify-between wrap gap-3" style="justify-content:center">
            <a href="/register" class="btn btn-lg" style="background:#fff;color:#0e1e1d" data-link>Get Started Free</a>
            <a href="/marketplace" class="btn btn-lg" style="border-color:#2dd4bf;color:#ccfbf1;background:transparent" data-link>Explore Exchanges</a>
          </div>
        </div>
      </div>
    </section>
  `;

  try {
    const [statsRes, coursesRes, matchesRes, roadmapsRes] = await Promise.all([
      api.get("/api/stats"),
      api.get("/api/courses?featured=true"),
      api.get("/api/exchanges/matches"),
      api.get("/api/roadmaps"),
    ]);

    const metricsEl = main.querySelector("#hero-metrics");
    if (metricsEl) {
      metricsEl.innerHTML = `
        <div class="hero-metric"><strong>${esc(statsRes.members)}</strong><span>Community members</span></div>
        <div class="hero-metric"><strong>${esc(statsRes.courses)}</strong><span>Published courses</span></div>
        <div class="hero-metric"><strong>${esc(statsRes.roadmaps)}</strong><span>Structured roadmaps</span></div>
        <div class="hero-metric"><strong>${esc(statsRes.exchanges)}</strong><span>Active exchanges</span></div>
      `;
    }

    const coursesEl = main.querySelector("#landing-courses");
    if (coursesEl) {
      coursesEl.innerHTML = coursesRes.courses.slice(0, 3).map(courseCardHtml).join("");
    }

    const matchesEl = main.querySelector("#landing-matches");
    if (matchesEl) {
      const top = matchesRes.matches.slice(0, 3);
      matchesEl.innerHTML = top.length
        ? top.map((m) => {
            if (m.user_a && m.user_b) {
              return `
                <div class="card card-pad card-hover">
                  <div class="flex items-center justify-between mb-3">
                    <span class="badge badge-brand">${esc(m.match_score)}% Match</span>
                    <span class="text-xs text-muted">Mutual swap</span>
                  </div>
                  <div class="flex items-center gap-3 mb-3">
                    ${avatarHtml(m.user_a, "avatar-sm")}
                    <div><div class="text-sm font-semibold">${esc(m.user_a.full_name)}</div><div class="text-xs text-muted">Offers ${esc(m.skill_a_teaches)}</div></div>
                  </div>
                  <div class="text-center text-muted text-xs mb-3" style="color:var(--brand)">${icon("swap", 14)}</div>
                  <div class="flex items-center gap-3 mb-4">
                    ${avatarHtml(m.user_b, "avatar-sm")}
                    <div><div class="text-sm font-semibold">${esc(m.user_b.full_name)}</div><div class="text-xs text-muted">Offers ${esc(m.skill_b_teaches)}</div></div>
                  </div>
                  <a href="/marketplace" class="btn btn-secondary btn-sm" style="width:100%" data-link>View Exchange</a>
                </div>
              `;
            }
            return `
              <div class="card card-pad card-hover">
                <div class="flex items-center justify-between mb-3">
                  <span class="badge badge-brand">${esc(m.match_score)}% Match</span>
                  <span class="text-xs text-muted">${m.is_mutual ? "Mutual match" : "Skill match"}</span>
                </div>
                <div class="flex items-center gap-3 mb-3">
                  ${avatarHtml(m.user)}
                  <div><div class="font-semibold">${esc(m.user.full_name)}</div><div class="text-xs text-muted">${esc(m.user.headline || "")}</div></div>
                </div>
                <div class="flex gap-2 wrap mb-4">
                  ${(m.teach_skills || []).slice(0, 2).map((s) => `<span class="skill-chip teach">${esc(s.skill_name)}</span>`).join("")}
                </div>
                <a href="/marketplace" class="btn btn-secondary btn-sm" style="width:100%" data-link>Connect & Exchange</a>
              </div>
            `;
          }).join("")
        : `<p class="text-muted">Explore the marketplace to connect with community members.</p>`;
    }

    const roadmapsEl = main.querySelector("#landing-roadmaps");
    if (roadmapsEl) {
      roadmapsEl.innerHTML = roadmapsRes.roadmaps.slice(0, 3).map((r) => `
        <a href="/roadmaps/${esc(r.slug)}" class="card card-pad card-hover" data-link>
          <div class="flex items-center justify-between mb-3">
            <span class="cat-icon">${icon(r.icon_name || "compass", 18)}</span>
            <span class="badge">${esc(r.difficulty)}</span>
          </div>
          <h3>${esc(r.title)}</h3>
          <p class="text-sm mt-2">${esc(r.description)}</p>
          <div class="flex items-center justify-between text-xs text-muted mt-4" style="padding-top:12px;border-top:1px solid var(--border)">
            <span>${esc(r.stage_count)} stages · ${esc(r.total_topics)} topics</span>
            <span>~${esc(r.estimated_hours)}h</span>
          </div>
        </a>
      `).join("");
    }
  } catch (err) {
    console.error(err);
  }
}
