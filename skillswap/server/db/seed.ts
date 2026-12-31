import { getDb } from "./database.ts";
import { hashPassword } from "../utils/security.ts";

export function seedIfEmpty(): void {
  const db = getDb();
  const count = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  if (count > 0) return;

  const { hash, salt } = hashPassword("SkillSwap2026!");

  const insertUser = db.prepare(`
    INSERT INTO users (id, full_name, email, password_hash, password_salt, role, headline, bio, location, avatar_url, experience_years, availability, is_mentor)
    VALUES (?, ?, ?, ?, ?, 'member', ?, ?, ?, '', ?, ?, ?)
  `);

  const users = [
    [
      "u-maya",
      "Maya Patel",
      "maya@skillswap.org",
      "Senior Frontend Engineer & Mentor",
      "I build accessible, fast React and TypeScript interfaces and love trading engineering coaching for visual design, photography, and storytelling.",
      "Toronto, Canada",
      6,
      "Tue & Thu evenings, Sat mornings (EST)",
      1,
    ],
    [
      "u-liam",
      "Liam O'Connor",
      "liam@skillswap.org",
      "Brand & UI/UX Designer",
      "Design systems specialist focused on Figma, typography, and product craft. Actively learning JavaScript and frontend engineering to ship my own prototypes.",
      "Dublin, Ireland",
      5,
      "Mon, Wed & Fri afternoons (GMT)",
      1,
    ],
    [
      "u-arjun",
      "Arjun Mehta",
      "arjun@skillswap.org",
      "Security Engineer & Ethical Hacker",
      "Working on web application security, threat modeling, and blue-team automation. Excited to swap cybersecurity workshops for data science & Python ML.",
      "Bengaluru, India",
      7,
      "Weekends & late evenings (IST)",
      1,
    ],
    [
      "u-sofia",
      "Sofia Alvarez",
      "sofia@skillswap.org",
      "Data Scientist & Python Educator",
      "Turning messy real-world datasets into clear decisions using Python, SQL, and Pandas. Looking to sharpen my cybersecurity fundamentals and public speaking.",
      "Austin, USA",
      4,
      "Weekday mornings & Sun (CST)",
      1,
    ],
    [
      "u-kenji",
      "Kenji Takahashi",
      "kenji@skillswap.org",
      "Growth Marketer & Documentary Photographer",
      "Helped three SaaS startups scale organic acquisition through content and SEO. On weekends I shoot editorial street photography and mentor creatives.",
      "Tokyo, Japan",
      6,
      "Sat & Sun (JST) / flexible async",
      1,
    ],
    [
      "u-claire",
      "Claire Dubois",
      "claire@skillswap.org",
      "Product Strategist & Communication Coach",
      "Former management consultant coaching founders on clear storytelling, pitch structure, and stakeholder communication. Trading strategy for web development & analytics.",
      "Lyon, France",
      8,
      "Tue–Thu evenings (CET)",
      1,
    ],
  ] as const;

  for (const u of users) {
    insertUser.run(u[0], u[1], u[2], hash, salt, u[3], u[4], u[5], u[6], u[7], u[8]);
  }

  const insertSkill = db.prepare(`
    INSERT INTO user_skills (id, user_id, skill_name, category, skill_type, proficiency, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const skills = [
    // Maya (perfect mutual match with Liam: JS <-> UI/UX & Graphic Design)
    ["sk-1", "u-maya", "JavaScript", "Web Development", "teach", "Expert", "Modern ES6+, async patterns, DOM & architecture"],
    ["sk-2", "u-maya", "React", "Web Development", "teach", "Expert", "Hooks, component patterns, state & performance"],
    ["sk-3", "u-maya", "HTML & CSS", "Web Development", "teach", "Expert", "Semantic markup, Flexbox, Grid & accessibility"],
    ["sk-4", "u-maya", "UI/UX Design", "UI/UX Design", "learn", "Beginner", "Want to design cleaner interfaces before coding"],
    ["sk-5", "u-maya", "Photography", "Photography", "learn", "Beginner", "Interested in natural-light portrait composition"],
    // Liam
    ["sk-6", "u-liam", "UI/UX Design", "UI/UX Design", "teach", "Expert", "Wireframing, Figma components & user testing"],
    ["sk-7", "u-liam", "Graphic Design", "Graphic Design", "teach", "Advanced", "Brand identity, layout grids & typography"],
    ["sk-8", "u-liam", "Figma", "UI/UX Design", "teach", "Expert", "Design systems, auto-layout & prototyping"],
    ["sk-9", "u-liam", "JavaScript", "Web Development", "learn", "Beginner", "Building interactive prototypes in code"],
    ["sk-10", "u-liam", "React", "Web Development", "learn", "Beginner", "Understanding component-based frontend apps"],
    // Arjun (perfect mutual match with Sofia: Cybersecurity <-> Python / Data Science)
    ["sk-11", "u-arjun", "Cybersecurity", "Cybersecurity", "teach", "Expert", "OWASP Top 10, network defense & threat modeling"],
    ["sk-12", "u-arjun", "Linux & Networking", "Cybersecurity", "teach", "Advanced", "Hardening servers, TCP/IP & packet analysis"],
    ["sk-13", "u-arjun", "Data Science", "Data Science", "learn", "Beginner", "Applying anomaly detection to security logs"],
    ["sk-14", "u-arjun", "Communication", "Communication", "learn", "Intermediate", "Presenting technical risk clearly to executives"],
    // Sofia
    ["sk-15", "u-sofia", "Data Science", "Data Science", "teach", "Expert", "EDA, visualization, statistical modeling & SQL"],
    ["sk-16", "u-sofia", "Python", "Programming", "teach", "Expert", "Clean Python, Pandas, NumPy & automation scripts"],
    ["sk-17", "u-sofia", "Cybersecurity", "Cybersecurity", "learn", "Beginner", "Securing APIs and data pipelines in production"],
    ["sk-18", "u-sofia", "Digital Marketing", "Digital Marketing", "learn", "Beginner", "Growing a technical newsletter & audience"],
    // Kenji
    ["sk-19", "u-kenji", "Digital Marketing", "Digital Marketing", "teach", "Expert", "SEO, content funnels & analytics-led growth"],
    ["sk-20", "u-kenji", "Photography", "Photography", "teach", "Expert", "Lighting, framing, color grading & storytelling"],
    ["sk-21", "u-kenji", "Python", "Programming", "learn", "Beginner", "Automating campaign reporting and scraping"],
    ["sk-22", "u-kenji", "Business", "Business", "learn", "Intermediate", "Financial modeling and SaaS unit economics"],
    // Claire
    ["sk-23", "u-claire", "Communication", "Communication", "teach", "Expert", "Public speaking, executive writing & pitching"],
    ["sk-24", "u-claire", "Business", "Business", "teach", "Expert", "Product strategy, pricing & stakeholder alignment"],
    ["sk-25", "u-claire", "HTML & CSS", "Web Development", "learn", "Beginner", "Shipping simple landing pages independently"],
    ["sk-26", "u-claire", "Data Science", "Data Science", "learn", "Beginner", "Making data-backed product roadmap decisions"],
  ] as const;

  for (const s of skills) {
    insertSkill.run(...s);
  }

  const insertCourse = db.prepare(`
    INSERT INTO courses (id, instructor_id, title, slug, short_description, description, thumbnail_url, category, difficulty, duration_hours, prerequisites, learning_objectives, status, is_exchangeable, rating_avg, rating_count, enrolment_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 1, ?, ?, ?)
  `);

  const courses = [
    [
      "c-fullstack-js",
      "u-maya",
      "Modern JavaScript & React Architecture",
      "modern-javascript-react-architecture",
      "Master component thinking, hooks, state management, and real-world API integration by building a production dashboard.",
      "A hands-on, project-driven course designed to take you from solid JavaScript fundamentals to shipping resilient React interfaces. Every module pairs concise video walkthroughs with practical exercises and peer code reviews arranged through SkillSwap exchanges.",
      "/assets/thumb-web-dev.jpg",
      "Web Development",
      "Intermediate",
      8.5,
      "Basic familiarity with HTML, CSS, and programming variables/functions.",
      JSON.stringify([
        "Write clean, modular ES6+ JavaScript with async/await",
        "Design reusable React components and custom hooks",
        "Fetch, cache, and gracefully handle REST API states",
        "Ship accessible, responsive interfaces ready for users",
      ]),
      4.9,
      4,
      128,
    ],
    [
      "c-uiux-systems",
      "u-liam",
      "Design Systems & Product UI Craft in Figma",
      "design-systems-product-ui-craft",
      "Build cohesive typography scales, spacing tokens, and accessible Figma component libraries inspired by Linear and Notion.",
      "Learn how strong product teams design clean, timeless software interfaces. We cover layout rhythm, color contrast, reusable auto-layout components, interactive prototyping, and smooth designer-to-engineer handoff.",
      "/assets/thumb-design.svg",
      "UI/UX Design",
      "Beginner",
      6.0,
      "No prior design tool experience required. A free Figma account is enough.",
      JSON.stringify([
        "Establish clean typography, spacing, and color token systems",
        "Create responsive Figma components using auto-layout and variants",
        "Apply visual hierarchy and WCAG contrast principles",
        "Run lightweight usability checks before engineering handoff",
      ]),
      4.8,
      3,
      96,
    ],
    [
      "c-cyber-defense",
      "u-arjun",
      "Practical Web Security & OWASP Foundations",
      "practical-web-security-owasp-foundations",
      "Understand how modern web vulnerabilities happen and how engineers defend APIs, authentication, and databases.",
      "Built for developers and aspiring security analysts, this course breaks down the OWASP Top 10 using safe, ethical labs. You will learn threat modeling, secure session design, SQL injection prevention, XSS mitigation, and practical hardening checklists.",
      "/assets/thumb-cyber.svg",
      "Cybersecurity",
      "Intermediate",
      7.5,
      "Basic understanding of HTTP requests, cookies, and web apps.",
      JSON.stringify([
        "Spot and remediate SQL injection, XSS, and CSRF risks",
        "Implement robust authentication and authorization checks",
        "Run lightweight threat models before launching features",
        "Use security headers and least-privilege database patterns",
      ]),
      4.9,
      2,
      84,
    ],
    [
      "c-data-science",
      "u-sofia",
      "Applied Data Analysis with Python & SQL",
      "applied-data-analysis-python-sql",
      "Go from raw spreadsheets to crisp visual stories using Pandas, SQL aggregations, and statistical intuition.",
      "Skip abstract theory and solve real product and business questions. Learn how to frame a metric, clean messy datasets with Python and SQL, detect outliers, visualize trends clearly, and present actionable recommendations.",
      "/assets/thumb-data.svg",
      "Data Science",
      "Beginner",
      9.0,
      "Basic computer literacy. No prior statistics background required.",
      JSON.stringify([
        "Write clear SQL joins, filters, and cohort aggregations",
        "Clean and transform CSV/JSON datasets in Pandas",
        "Choose the right chart to communicate insights accurately",
        "Avoid common bias and correlation traps in analysis",
      ]),
      4.7,
      2,
      112,
    ],
    [
      "c-growth-marketing",
      "u-kenji",
      "Organic Growth & Content Strategy for Startups",
      "organic-growth-content-strategy",
      "Build repeatable SEO, newsletter, and community acquisition loops without burning money on paid ads.",
      "A practical playbook for founders, makers, and marketers. You will audit real search intent, design a high-trust editorial calendar, craft landing pages that convert, and track meaningful retention metrics.",
      "/assets/thumb-marketing.svg",
      "Digital Marketing",
      "Beginner",
      4.5,
      "Helpful to have a project, product, or idea you want to promote.",
      JSON.stringify([
        "Map search intent and topic clusters for organic discovery",
        "Write crisp positioning copy that speaks to real pain points",
        "Design a sustainable weekly content distribution workflow",
        "Measure funnel conversion and double down on what works",
      ]),
      4.8,
      2,
      73,
    ],
    [
      "c-editorial-photo",
      "u-kenji",
      "Natural Light Photography & Visual Storytelling",
      "natural-light-photography-storytelling",
      "Master framing, window light, exposure triangles, and consistent color grading using any camera or phone.",
      "Great photography is about noticing light and emotion, not expensive gear. Follow real location shoots to learn composition rules, portrait direction, shadow control, and calm editorial editing.",
      "/assets/thumb-photo.svg",
      "Photography",
      "Beginner",
      5.0,
      "Any mirrorless camera, DSLR, or modern smartphone.",
      JSON.stringify([
        "Balance shutter speed, aperture, and ISO intuitively",
        "Shape soft directional lighting indoors and outdoors",
        "Compose clean, distraction-free documentary frames",
        "Build a repeatable, understated color-grading workflow",
      ]),
      4.9,
      1,
      64,
    ],
    [
      "c-comm-strategy",
      "u-claire",
      "Executive Communication & Clear Storytelling",
      "executive-communication-storytelling",
      "Structure persuasive memos, project pitches, and presentations that win trust in the first two minutes.",
      "Whether you are defending a technical architecture or pitching a startup idea, clarity is a career multiplier. Practice pyramid structuring, crisp slide narratives, active listening, and confident Q&A delivery.",
      "/assets/thumb-business.svg",
      "Communication",
      "Intermediate",
      3.5,
      "Open to all backgrounds; bring one draft memo or deck to refine.",
      JSON.stringify([
        "Lead with the answer using structured executive briefs",
        "Turn complex technical details into clear stakeholder stories",
        "Design minimal, readable presentation narratives",
        "Handle tough questions calmly and constructively",
      ]),
      4.8,
      2,
      89,
    ],
    [
      "c-python-auto",
      "u-sofia",
      "Python Programming & Everyday Automation",
      "python-programming-everyday-automation",
      "Learn Python from scratch and automate repetitive file, API, and reporting tasks within your first week.",
      "Designed for complete beginners and busy professionals. Learn Python syntax cleanly, build confidence with functions and data structures, interact with REST APIs, and assemble three practical automation scripts.",
      "/assets/thumb-python.svg",
      "Programming",
      "Beginner",
      6.5,
      "No coding background required.",
      JSON.stringify([
        "Master Python fundamentals, loops, functions, and modules",
        "Read and write CSV, JSON, and local files safely",
        "Consume public JSON APIs with clean error handling",
        "Structure maintainable scripts you can reuse at work",
      ]),
      4.9,
      2,
      141,
    ],
    [
      "c-brand-design",
      "u-liam",
      "Graphic Design Fundamentals & Brand Grids",
      "graphic-design-fundamentals-brand-grids",
      "Learn visual balance, Swiss grid systems, pairing typefaces, and building memorable brand identities.",
      "A concise studio-style course focused on timeless graphic design principles. Work through real poster, deck, and identity exercises with feedback from peers inside the SkillSwap design community.",
      "/assets/thumb-design.svg",
      "Graphic Design",
      "Beginner",
      5.5,
      "None — works with Figma, Illustrator, or paper sketches.",
      JSON.stringify([
        "Apply modular grids for calm, balanced editorial layouts",
        "Pair display and body typefaces with confidence",
        "Build restrained, high-impact brand color palettes",
        "Present identity concepts with clear rationale",
      ]),
      4.6,
      1,
      58,
    ],
  ] as const;

  for (const c of courses) {
    insertCourse.run(...c);
  }

  // Modules & Lessons for featured courses
  const insertModule = db.prepare(
    "INSERT INTO course_modules (id, course_id, title, description, sort_order) VALUES (?, ?, ?, ?, ?)",
  );
  const insertLesson = db.prepare(
    "INSERT INTO lessons (id, module_id, title, lesson_type, content_url, resource_name, summary, duration_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );

  const courseStructures: Array<{
    courseId: string;
    modules: Array<{ id: string; title: string; desc: string; lessons: Array<[string, string, string, string, number]> }>;
  }> = [
    {
      courseId: "c-fullstack-js",
      modules: [
        {
          id: "m-js-1",
          title: "Module 1: Modern JavaScript Foundations",
          desc: "Clean syntax, immutability, and async data flows.",
          lessons: [
            ["l-js-1", "Thinking in Modules & Pure Functions", "video", "Understand how small, predictable functions keep codebases easy to refactor.", 18],
            ["l-js-2", "Promises, Async/Await & Fetch Patterns", "video", "Handle network latency, retries, and cancellation gracefully.", 24],
            ["l-js-3", "ES6+ Quick Reference Sheet", "pdf", "Concise cheat sheet covering destructuring, array helpers, and optional chaining.", 10],
          ],
        },
        {
          id: "m-js-2",
          title: "Module 2: React Components & State",
          desc: "Building scalable UI hierarchies with hooks.",
          lessons: [
            ["l-js-4", "Composition Over Prop Drilling", "video", "Model clean component APIs that stay flexible as requirements grow.", 22],
            ["l-js-5", "Designing Custom Hooks for Async UI", "article", "Extract loading, error, and optimistic update logic cleanly.", 15],
            ["l-js-6", "Capstone Brief: Peer Dashboard Project", "pdf", "Step-by-step project prompt ready for a SkillSwap review session.", 12],
          ],
        },
      ],
    },
    {
      courseId: "c-uiux-systems",
      modules: [
        {
          id: "m-ux-1",
          title: "Module 1: Visual Hierarchy & Design Tokens",
          desc: "Typography, spacing rhythm, and contrast.",
          lessons: [
            ["l-ux-1", "The 4px/8px Spatial Grid in Practice", "video", "Create calm layouts with predictable padding and alignment.", 16],
            ["l-ux-2", "Color Roles & Accessible Contrast", "article", "Build neutral canvases with restrained primary and accent tones.", 14],
          ],
        },
        {
          id: "m-ux-2",
          title: "Module 2: Figma Components & Prototyping",
          desc: "Auto-layout mastery and developer handoff.",
          lessons: [
            ["l-ux-3", "Reusable Buttons, Inputs & Cards", "video", "Leverage variants and component properties effectively.", 26],
            ["l-ux-4", "Design System Starter Kit", "pdf", "Printable checklist for auditing your UI components.", 8],
          ],
        },
      ],
    },
    {
      courseId: "c-cyber-defense",
      modules: [
        {
          id: "m-cy-1",
          title: "Module 1: Web Threat Fundamentals",
          desc: "How attackers think and where bugs hide.",
          lessons: [
            ["l-cy-1", "Anatomy of an HTTP Request & Session", "video", "Headers, cookies, SameSite flags, and CORS essentials.", 20],
            ["l-cy-2", "Stopping SQL Injection & XSS Cold", "video", "Parameterized queries and contextual output encoding.", 28],
          ],
        },
        {
          id: "m-cy-2",
          title: "Module 2: Authentication & Hardening",
          desc: "Defense-in-depth for production services.",
          lessons: [
            ["l-cy-3", "Password Hashing & JWT Pitfalls", "article", "Why scrypt/argon2 beat SHA-256 and how to rotate secrets.", 18],
            ["l-cy-4", "Pre-Launch Security Checklist", "pdf", "Practical 25-point audit before shipping any web app.", 12],
          ],
        },
      ],
    },
    {
      courseId: "c-data-science",
      modules: [
        {
          id: "m-ds-1",
          title: "Module 1: Analytical Thinking & SQL",
          desc: "Turning raw rows into trustworthy metrics.",
          lessons: [
            ["l-ds-1", "Framing Better Product Questions", "video", "Define success metrics before opening a notebook.", 15],
            ["l-ds-2", "Joins, CTEs & Window Functions", "video", "Write readable analytical SQL queries that scale.", 30],
          ],
        },
        {
          id: "m-ds-2",
          title: "Module 2: Python Exploration & Charts",
          desc: "Communicating insights cleanly.",
          lessons: [
            ["l-ds-3", "Cleaning Messy Datasets in Pandas", "video", "Missing values, duplicates, types, and sanity checks.", 24],
            ["l-ds-4", "Data Storytelling Workbook", "pdf", "Templates for presenting clear findings to non-technical teams.", 10],
          ],
        },
      ],
    },
  ];

  // Add standard intro module for remaining courses so every course has real curriculum
  for (const cs of courseStructures) {
    cs.modules.forEach((m, mi) => {
      insertModule.run(m.id, cs.courseId, m.title, m.desc, mi);
      m.lessons.forEach((l, li) => {
        insertLesson.run(l[0], m.id, l[1], l[2], "", l[2] === "pdf" ? `${l[1]}.pdf` : "", l[3], l[4], li);
      });
    });
  }

  const extraCourseIds = [
    ["c-growth-marketing", "m-gm-1", "Organic Channels & Positioning", "l-gm-1", "Mapping High-Intent Search Topics"],
    ["c-editorial-photo", "m-ph-1", "Light, Composition & Color", "l-ph-1", "Reading Natural Window Light"],
    ["c-comm-strategy", "m-cm-1", "Structured Executive Writing", "l-cm-1", "The Pyramid Principle in 10 Minutes"],
    ["c-python-auto", "m-py-1", "Core Python & File Automation", "l-py-1", "Building Your First Automation Script"],
    ["c-brand-design", "m-bd-1", "Grid Systems & Type Pairing", "l-bd-1", "Designing Balanced Editorial Layouts"],
  ] as const;

  for (const [cid, mid, mtitle, lid, ltitle] of extraCourseIds) {
    insertModule.run(mid, cid, `Module 1: ${mtitle}`, "Core concepts and hands-on peer assignment.", 0);
    insertLesson.run(lid, mid, ltitle, "video", "", "", "Guided walkthrough with practical exercises and exchange prompts.", 20, 0);
    insertLesson.run(`${lid}-2`, mid, "Practice Workbook & Discussion Prompts", "pdf", "", "Workbook.pdf", "Downloadable companion guide to share with your SkillSwap partner.", 12, 1);
  }

  // Enrolments (Maya is enrolled in UI/UX and Photography)
  const insertEnrol = db.prepare(`
    INSERT INTO enrolments (id, user_id, course_id, progress_percent, completed_lesson_ids, access_type)
    VALUES (?, ?, ?, ?, ?, 'exchange')
  `);
  insertEnrol.run("enr-1", "u-maya", "c-uiux-systems", 50, JSON.stringify(["l-ux-1", "l-ux-2"]));
  insertEnrol.run("enr-2", "u-maya", "c-editorial-photo", 25, JSON.stringify(["l-ph-1"]));
  insertEnrol.run("enr-3", "u-liam", "c-fullstack-js", 33, JSON.stringify(["l-js-1", "l-js-2"]));
  insertEnrol.run("enr-4", "u-arjun", "c-data-science", 50, JSON.stringify(["l-ds-1", "l-ds-2"]));
  insertEnrol.run("enr-5", "u-sofia", "c-cyber-defense", 25, JSON.stringify(["l-cy-1"]));

  // Skill Exchange Requests
  const insertEx = db.prepare(`
    INSERT INTO skill_exchange_requests (id, requester_id, recipient_id, offered_skill, requested_skill, course_id, message, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertEx.run(
    "ex-1",
    "u-liam",
    "u-maya",
    "UI/UX Design",
    "JavaScript",
    "c-fullstack-js",
    "Hi Maya! I saw you want to learn UI/UX design. Happy to review your Figma wireframes and teach design systems in exchange for weekly JavaScript sessions.",
    "in_progress",
  );
  insertEx.run(
    "ex-2",
    "u-kenji",
    "u-maya",
    "Photography",
    "React",
    "c-fullstack-js",
    "Would love to swap natural-light photography coaching for help refactoring my portfolio site in React.",
    "pending",
  );
  insertEx.run(
    "ex-3",
    "u-arjun",
    "u-sofia",
    "Cybersecurity",
    "Data Science",
    "c-data-science",
    "Let's exchange OWASP security fundamentals for hands-on Pandas & anomaly detection labs.",
    "accepted",
  );

  // Exchange Match
  db.prepare(`
    INSERT INTO exchange_matches (id, user_a_id, user_b_id, skill_a_teaches, skill_b_teaches, match_score, status, exchange_request_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run("mt-1", "u-maya", "u-liam", "JavaScript", "UI/UX Design", 96, "connected", "ex-1");

  // 6 Structured Learning Roadmaps
  const insertRoadmap = db.prepare(`
    INSERT INTO roadmaps (id, slug, title, category, description, difficulty, estimated_hours, icon_name, stages_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const roadmaps = [
    {
      id: "rm-fullstack",
      slug: "full-stack-web-development",
      title: "Full Stack Web Development",
      category: "Web Development",
      description: "Go from HTML & CSS basics to building, securing, and deploying full-stack web applications.",
      difficulty: "Beginner",
      hours: 120,
      icon: "code",
      stages: [
        {
          id: "s1",
          title: "Stage 1: Fundamentals",
          topics: [
            { id: "fs-html", title: "Semantic HTML5 & Accessibility", summary: "Structure meaningful documents, forms, and ARIA roles.", courseKeyword: "JavaScript" },
            { id: "fs-css", title: "CSS Layout: Flexbox & Grid", summary: "Build fluid responsive interfaces without hacks.", courseKeyword: "Design" },
            { id: "fs-js", title: "Modern JavaScript (ES6+)", summary: "Functions, promises, DOM events, and async APIs.", courseKeyword: "JavaScript" },
          ],
        },
        {
          id: "s2",
          title: "Stage 2: Frontend Development",
          topics: [
            { id: "fs-react", title: "React Components & Hooks", summary: "Model UI state cleanly with reusable components.", courseKeyword: "React" },
            { id: "fs-resp", title: "Responsive Design Systems", summary: "Tokens, spacing scales, and multi-device testing.", courseKeyword: "UI/UX" },
            { id: "fs-api", title: "REST API Integration", summary: "Loading, error handling, pagination, and optimistic UI.", courseKeyword: "JavaScript" },
          ],
        },
        {
          id: "s3",
          title: "Stage 3: Backend Development",
          topics: [
            { id: "fs-node", title: "Node.js / Deno Runtime & HTTP", summary: "Build fast, stateless API services and middleware.", courseKeyword: "Python" },
            { id: "fs-express", title: "Routing, Validation & REST Design", summary: "Structure endpoints, status codes, and clean controllers.", courseKeyword: "JavaScript" },
            { id: "fs-db", title: "Relational Databases & SQL", summary: "Schema normalization, foreign keys, and indexing.", courseKeyword: "SQL" },
          ],
        },
        {
          id: "s4",
          title: "Stage 4: Production & Security",
          topics: [
            { id: "fs-auth", title: "Authentication & Sessions", summary: "Password hashing, JWTs, cookies, and RBAC.", courseKeyword: "Security" },
            { id: "fs-deploy", title: "Deployment & CI/CD", summary: "Environment variables, containers, and health checks.", courseKeyword: "Security" },
            { id: "fs-sec", title: "Web Security Hardening", summary: "Mitigate XSS, CSRF, and SQL injection.", courseKeyword: "OWASP" },
            { id: "fs-cap", title: "Capstone Full-Stack Project", summary: "Ship an end-to-end app and run a peer code review.", courseKeyword: "React" },
          ],
        },
      ],
    },
    {
      id: "rm-cyber",
      slug: "cybersecurity",
      title: "Cybersecurity Engineer",
      category: "Cybersecurity",
      description: "Build strong foundations in networking, Linux, ethical hacking, and defensive engineering.",
      difficulty: "Intermediate",
      hours: 95,
      icon: "shield",
      stages: [
        {
          id: "cs1",
          title: "Stage 1: Core Infrastructure",
          topics: [
            { id: "cy-net", title: "TCP/IP, DNS & HTTP Internals", summary: "Understand how packets and web requests travel.", courseKeyword: "Security" },
            { id: "cy-linux", title: "Linux Command Line & Permissions", summary: "Users, SSH, systemd, and process hardening.", courseKeyword: "Security" },
          ],
        },
        {
          id: "cs2",
          title: "Stage 2: Application Security",
          topics: [
            { id: "cy-owasp", title: "OWASP Top 10 Vulnerabilities", summary: "Identify injection, broken access control, and SSRF.", courseKeyword: "OWASP" },
            { id: "cy-auth", title: "Identity, OAuth & Cryptography Basics", summary: "Hashing, TLS, signing tokens, and key hygiene.", courseKeyword: "Security" },
          ],
        },
        {
          id: "cs3",
          title: "Stage 3: Defense & Operations",
          topics: [
            { id: "cy-siem", title: "Logging, Monitoring & Incident Response", summary: "Detect anomalies and contain breaches rapidly.", courseKeyword: "Data" },
            { id: "cy-threat", title: "Threat Modeling Workshops", summary: "Review architectures proactively with engineering teams.", courseKeyword: "Communication" },
          ],
        },
      ],
    },
    {
      id: "rm-python",
      slug: "python-programming",
      title: "Python Programming",
      category: "Programming",
      description: "Progress from clean Python fundamentals to automation, APIs, testing, and data tools.",
      difficulty: "Beginner",
      hours: 60,
      icon: "terminal",
      stages: [
        {
          id: "py1",
          title: "Stage 1: Core Language",
          topics: [
            { id: "py-syn", title: "Syntax, Types & Control Flow", summary: "Variables, loops, lists, dicts, and list comprehensions.", courseKeyword: "Python" },
            { id: "py-fn", title: "Functions, Modules & Virtual Envs", summary: "Write reusable packages with clean dependencies.", courseKeyword: "Python" },
          ],
        },
        {
          id: "py2",
          title: "Stage 2: Real-World Scripting",
          topics: [
            { id: "py-files", title: "Files, CSV & JSON Processing", summary: "Clean and transform real datasets reliably.", courseKeyword: "Data" },
            { id: "py-http", title: "Consuming REST APIs", summary: "Requests, timeouts, retries, and pagination.", courseKeyword: "Python" },
          ],
        },
        {
          id: "py3",
          title: "Stage 3: Testing & Specialization",
          topics: [
            { id: "py-test", title: "Unit Testing with Pytest", summary: "Verify edge cases and ship confident refactors.", courseKeyword: "Python" },
            { id: "py-auto", title: "CLI & Workflow Automation Capstone", summary: "Automate a weekly task and share it with a peer.", courseKeyword: "Automation" },
          ],
        },
      ],
    },
    {
      id: "rm-data",
      slug: "data-science",
      title: "Data Science & Analytics",
      category: "Data Science",
      description: "Combine SQL, Python, statistics, and storytelling to drive smarter product decisions.",
      difficulty: "Intermediate",
      hours: 100,
      icon: "chart",
      stages: [
        {
          id: "ds1",
          title: "Stage 1: Data Foundations",
          topics: [
            { id: "ds-sql", title: "Analytical SQL & Aggregations", summary: "Joins, CTEs, cohorts, and window functions.", courseKeyword: "SQL" },
            { id: "ds-pd", title: "Data Wrangling with Pandas", summary: "Clean nulls, reshape tables, and validate pipelines.", courseKeyword: "Data" },
          ],
        },
        {
          id: "ds2",
          title: "Stage 2: Statistics & Visualization",
          topics: [
            { id: "ds-stat", title: "Probability & Hypothesis Testing", summary: "Confidence intervals, A/B tests, and significance.", courseKeyword: "Data" },
            { id: "ds-viz", title: "Executive Charts & Storytelling", summary: "Design accurate, persuasive visual narratives.", courseKeyword: "Communication" },
          ],
        },
        {
          id: "ds3",
          title: "Stage 3: Applied Modeling",
          topics: [
            { id: "ds-ml", title: "Supervised ML Foundations", summary: "Regression, classification, and avoiding overfitting.", courseKeyword: "Python" },
            { id: "ds-case", title: "End-to-End Case Study", summary: "Publish an analysis deck and request mentor critique.", courseKeyword: "Data" },
          ],
        },
      ],
    },
    {
      id: "rm-uiux",
      slug: "ui-ux-design",
      title: "UI/UX Product Design",
      category: "UI/UX Design",
      description: "Learn user research, typography, wireframing, Figma systems, and interactive prototyping.",
      difficulty: "Beginner",
      hours: 70,
      icon: "layers",
      stages: [
        {
          id: "ux1",
          title: "Stage 1: Design Fundamentals",
          topics: [
            { id: "ux-type", title: "Typography & Grid Rhythm", summary: "Hierarchy, readable measure, and Swiss layout basics.", courseKeyword: "Graphic" },
            { id: "ux-color", title: "Color Theory & WCAG Accessibility", summary: "Balanced palettes with strong legibility.", courseKeyword: "UI/UX" },
          ],
        },
        {
          id: "ux2",
          title: "Stage 2: Systems & Prototyping",
          topics: [
            { id: "ux-fig", title: "Figma Auto-Layout & Variants", summary: "Reusable libraries that mirror code components.", courseKeyword: "UI/UX" },
            { id: "ux-proto", title: "Interactive Flows & Usability Testing", summary: "Validate ideas quickly with real users.", courseKeyword: "UI/UX" },
          ],
        },
      ],
    },
    {
      id: "rm-marketing",
      slug: "digital-marketing",
      title: "Digital Marketing & Growth",
      category: "Digital Marketing",
      description: "Master SEO, editorial content, positioning, conversion experiments, and growth analytics.",
      difficulty: "Beginner",
      hours: 50,
      icon: "trending",
      stages: [
        {
          id: "mk1",
          title: "Stage 1: Positioning & Audience",
          topics: [
            { id: "mk-pos", title: "Customer Interviews & Messaging", summary: "Uncover real jobs-to-be-done and crisp hooks.", courseKeyword: "Marketing" },
            { id: "mk-seo", title: "Search Intent & Editorial SEO", summary: "Create useful content people discover organically.", courseKeyword: "Marketing" },
          ],
        },
        {
          id: "mk2",
          title: "Stage 2: Distribution & Measurement",
          topics: [
            { id: "mk-fun", title: "Funnels, Landing Pages & Email", summary: "Turn readers into active community members.", courseKeyword: "Communication" },
            { id: "mk-ana", title: "Cohort Metrics & Experimentation", summary: "Measure what compounds and retire weak channels.", courseKeyword: "Data" },
          ],
        },
      ],
    },
  ];

  for (const r of roadmaps) {
    insertRoadmap.run(r.id, r.slug, r.title, r.category, r.description, r.difficulty, r.hours, r.icon, JSON.stringify(r.stages));
  }

  // Roadmap progress for Maya
  db.prepare(`
    INSERT INTO roadmap_progress (id, user_id, roadmap_id, completed_topic_ids)
    VALUES (?, ?, ?, ?)
  `).run("rp-1", "u-maya", "rm-uiux", JSON.stringify(["ux-type", "ux-color"]));
  db.prepare(`
    INSERT INTO roadmap_progress (id, user_id, roadmap_id, completed_topic_ids)
    VALUES (?, ?, ?, ?)
  `).run("rp-2", "u-maya", "rm-fullstack", JSON.stringify(["fs-html", "fs-css", "fs-js", "fs-react"]));

  // Doubt Sessions
  const insertSession = db.prepare(`
    INSERT INTO doubt_sessions (id, learner_id, mentor_id, topic, skill_category, description, scheduled_date, scheduled_time, duration_minutes, meeting_link, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertSession.run(
    "dsess-1",
    "u-maya",
    "u-liam",
    "Figma Auto-Layout & Token Review",
    "UI/UX Design",
    "Walk through my dashboard wireframe and tighten spacing hierarchy.",
    "2026-12-28",
    "18:00",
    45,
    "https://meet.skillswap.org/room/maya-liam-ux",
    "confirmed",
  );
  insertSession.run(
    "dsess-2",
    "u-sofia",
    "u-arjun",
    "Hardening JWT Auth in APIs",
    "Cybersecurity",
    "Quick review of cookie flags, rate limits, and token expiry best practices.",
    "2026-12-30",
    "15:30",
    30,
    "",
    "requested",
  );
  insertSession.run(
    "dsess-3",
    "u-maya",
    "u-kenji",
    "Portrait Window Lighting Q&A",
    "Photography",
    "Discussed reflector placement and exposure compensation for indoor portraits.",
    "2026-12-18",
    "11:00",
    30,
    "https://meet.skillswap.org/room/maya-kenji-photo",
    "completed",
  );

  // Reviews
  const insertReview = db.prepare(`
    INSERT INTO reviews (id, reviewer_id, target_type, course_id, target_user_id, rating, comment)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertReview.run("rv-1", "u-liam", "course", "c-fullstack-js", null, 5, "Best practical breakdown of React hooks I have seen. Pairing it with our live exchange made everything click.");
  insertReview.run("rv-2", "u-claire", "course", "c-fullstack-js", null, 5, "Clear pacing, zero fluff, and realistic dashboard exercises.");
  insertReview.run("rv-3", "u-maya", "course", "c-uiux-systems", null, 5, "Immediately upgraded how I think about spacing tokens and contrast.");
  insertReview.run("rv-4", "u-sofia", "course", "c-cyber-defense", null, 5, "Eye-opening OWASP walkthroughs explained from an engineer's point of view.");
  insertReview.run("rv-5", "u-arjun", "course", "c-data-science", null, 5, "Concise SQL and Pandas modules with practical examples.");
  insertReview.run("rv-6", "u-maya", "user", null, "u-liam", 5, "Thoughtful mentor—gave actionable Figma feedback and was great to trade JavaScript lessons with.");

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, body, link_path, is_read)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run("n-1", "u-maya", "exchange", "New Skill Exchange Request", "Kenji Takahashi wants to trade Photography for React.", "/marketplace", 0);
  insertNotif.run("n-2", "u-maya", "session", "Doubt Session Confirmed", "Liam O'Connor confirmed your Figma Auto-Layout review for Dec 28 at 18:00.", "/sessions", 0);
  insertNotif.run("n-3", "u-maya", "match", "96% Mutual Match Found", "Liam teaches UI/UX Design and wants to learn JavaScript.", "/marketplace", 1);

  // Messages
  const insertMsg = db.prepare(`
    INSERT INTO messages (id, sender_id, recipient_id, exchange_request_id, body, is_read)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertMsg.run("msg-1", "u-liam", "u-maya", "ex-1", "Hey Maya! Excited for our React <-> Figma exchange. Want to kick off with your dashboard wireframes on Monday?", 1);
  insertMsg.run("msg-2", "u-maya", "u-liam", "ex-1", "Sounds great! I'll share the repo and a draft screen ahead of time so we can dive straight into tokens.", 1);
  insertMsg.run("msg-3", "u-liam", "u-maya", "ex-1", "Perfect. I also uploaded the Figma checklist in Module 2 if you want a quick preview.", 0);
}
