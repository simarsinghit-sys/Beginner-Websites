/* =====================================================================
   SOLSTICE ROASTERS — INTERACTIVE SCRIPT
   Vanilla JavaScript with no libraries required.
===================================================================== */

// 1. LIGHT / DARK THEME TOGGLE
const html = document.documentElement;
const themeToggle = document.getElementById("themeToggle");

// Load previously saved preference (if any)
const savedTheme = localStorage.getItem("solstice-theme");
if (savedTheme) {
  html.setAttribute("data-theme", savedTheme);
}

themeToggle.addEventListener("click", () => {
  const currentTheme = html.getAttribute("data-theme");
  const nextTheme = currentTheme === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", nextTheme);
  localStorage.setItem("solstice-theme", nextTheme);
});

// 2. MOBILE NAVIGATION MENU
const hamburger = document.getElementById("hamburger");
const navLinks = document.getElementById("navLinks");

hamburger.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  hamburger.setAttribute("aria-expanded", String(isOpen));
});

// Close mobile menu when a link is clicked
navLinks.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    hamburger.setAttribute("aria-expanded", "false");
  });
});

// 3. MENU CATEGORY FILTER
const filterButtons = document.querySelectorAll(".filter-btn");
const menuCards = document.querySelectorAll(".menu-card");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selected = button.dataset.filter;

    // Highlight the clicked button
    filterButtons.forEach((btn) => btn.classList.remove("active"));
    button.classList.add("active");

    // Show matching menu cards and hide the rest
    menuCards.forEach((card) => {
      const matches = selected === "all" || card.dataset.category === selected;
      card.classList.toggle("hidden", !matches);
    });
  });
});

// 4. SCROLL REVEAL ANIMATION
const revealItems = document.querySelectorAll(".reveal");

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

revealItems.forEach((item) => observer.observe(item));

// 5. NEWSLETTER FORM FEEDBACK
const newsletterForm = document.getElementById("newsletterForm");
const emailInput = document.getElementById("emailInput");
const formMessage = document.getElementById("formMessage");

newsletterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const email = emailInput.value.trim();

  if (!email || !email.includes("@")) {
    formMessage.textContent = "Please enter a valid email address.";
    formMessage.className = "form-message error";
    return;
  }

  formMessage.textContent = `Thanks for joining, ${email}! Check your inbox Sunday morning.`;
  formMessage.className = "form-message success";
  newsletterForm.reset();
});

// 6. AUTO-UPDATE FOOTER YEAR
document.getElementById("year").textContent = new Date().getFullYear();
