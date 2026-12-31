import { api } from "../api.js";
import { icon } from "../icons.js";
import { setState } from "../store.js";
import { esc, toast } from "../ui.js";

function authAside() {
  return `
    <div class="auth-aside">
      <div class="brand-logo" style="color:#fff">
        <span class="brand-mark">${icon("swap", 18)}</span>
        SkillSwap
      </div>
      <div>
        <h2>Learn Something.<br>Teach Something.<br>Exchange Everything.</h2>
        <p>Join a global peer-to-peer community trading coding, design, security, data science, marketing, and creative craft—with zero tuition fees.</p>
      </div>
      <div class="text-sm" style="color:#8db5ac">
        "The best way to master a skill is to share it with someone curious."
      </div>
    </div>
  `;
}

function bindPasswordToggles(root) {
  root.querySelectorAll("[data-toggle-pw]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = root.querySelector(`#${btn.dataset.togglePw}`);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.innerHTML = icon(show ? "eyeOff" : "eye", 16);
    });
  });
}

export function renderLogin(main, navigate, query) {
  main.innerHTML = `
    <div class="auth-shell">
      ${authAside()}
      <div class="auth-panel">
        <div class="auth-box">
          <h1>Welcome back</h1>
          <p class="mt-2 mb-6">Sign in to manage your courses, exchanges, and roadmaps.</p>
          <div id="auth-feedback"></div>
          <form id="login-form" novalidate>
            <div class="field">
              <label for="login-email">Email address</label>
              <input id="login-email" name="email" type="email" class="input" placeholder="you@example.com" required autocomplete="email">
            </div>
            <div class="field">
              <div class="flex items-center justify-between">
                <label for="login-password">Password</label>
                <a href="/forgot-password" class="text-xs font-semibold" style="color:var(--brand)" data-link>Forgot password?</a>
              </div>
              <div class="input-icon-wrap">
                <input id="login-password" name="password" type="password" class="input" placeholder="Enter your password" required autocomplete="current-password" style="padding-left:12px;padding-right:40px">
                <button type="button" class="trail-btn" data-toggle-pw="login-password" aria-label="Toggle password visibility">${icon("eye", 16)}</button>
              </div>
            </div>
            <label class="flex items-center gap-2 text-sm mb-4" style="cursor:pointer">
              <input type="checkbox" name="remember" checked> Remember me for 30 days
            </label>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%">Sign in</button>
          </form>

          <div class="card card-pad mt-4" style="background:var(--brand-soft);border-color:var(--brand-border);padding:14px 16px">
            <div class="flex items-center justify-between gap-2 wrap">
              <div class="text-xs">
                <div class="font-semibold" style="color:var(--brand-dark)">Demo Member Account</div>
                <div class="text-muted">maya@skillswap.org · SkillSwap2026!</div>
              </div>
              <button type="button" id="demo-login-btn" class="btn btn-secondary btn-sm">Use Demo</button>
            </div>
          </div>

          <p class="text-sm text-muted mt-6" style="text-align:center">
            Don't have an account? <a href="/register" class="font-semibold" style="color:var(--brand)" data-link>Create one free</a>
          </p>
          <p class="text-xs text-muted mt-3" style="text-align:center">
            Google OAuth is ready to configure via <code>GOOGLE_CLIENT_ID</code> in production deployments.
          </p>
        </div>
      </div>
    </div>
  `;

  bindPasswordToggles(main);
  const feedback = main.querySelector("#auth-feedback");
  const form = main.querySelector("#login-form");

  const doLogin = async (email, password, remember) => {
    feedback.innerHTML = "";
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const res = await api.post("/api/auth/login", { email, password, remember });
      const me = await api.get("/api/auth/me");
      setState({
        user: me.user || res.user,
        unreadNotifications: me.unreadNotifications || 0,
        unreadMessages: me.unreadMessages || 0,
      });
      toast(`Welcome back, ${res.user.full_name.split(" ")[0]}!`, "success");
      const next = query.get("next");
      navigate(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
    } catch (err) {
      feedback.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    doLogin(form.email.value.trim(), form.password.value, form.remember.checked);
  });

  main.querySelector("#demo-login-btn").addEventListener("click", () => {
    form.email.value = "maya@skillswap.org";
    form.password.value = "SkillSwap2026!";
    doLogin("maya@skillswap.org", "SkillSwap2026!", true);
  });
}

export function renderRegister(main, navigate) {
  let uploadedAvatar = "";
  main.innerHTML = `
    <div class="auth-shell">
      ${authAside()}
      <div class="auth-panel">
        <div class="auth-box">
          <h1>Create your account</h1>
          <p class="mt-2 mb-6">Start teaching what you know and learning what matters to you.</p>
          <div id="auth-feedback"></div>
          <form id="register-form" novalidate>
            <div class="field">
              <label for="reg-name">Full name</label>
              <input id="reg-name" name="fullName" type="text" class="input" placeholder="Alex Rivera" required>
            </div>
            <div class="field">
              <label for="reg-email">Email address</label>
              <input id="reg-email" name="email" type="email" class="input" placeholder="alex@example.com" required autocomplete="email">
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="reg-password">Password</label>
                <div class="input-icon-wrap">
                  <input id="reg-password" name="password" type="password" class="input" placeholder="8+ chars, letter & number" required style="padding-left:12px;padding-right:38px">
                  <button type="button" class="trail-btn" data-toggle-pw="reg-password" aria-label="Toggle password">${icon("eye", 15)}</button>
                </div>
              </div>
              <div class="field">
                <label for="reg-confirm">Confirm password</label>
                <div class="input-icon-wrap">
                  <input id="reg-confirm" name="confirmPassword" type="password" class="input" placeholder="Repeat password" required style="padding-left:12px;padding-right:38px">
                  <button type="button" class="trail-btn" data-toggle-pw="reg-confirm" aria-label="Toggle confirm password">${icon("eye", 15)}</button>
                </div>
              </div>
            </div>
            <div class="field">
              <label for="reg-avatar">Profile picture <span class="text-muted">(optional)</span></label>
              <div class="flex items-center gap-3">
                <input id="reg-avatar" type="file" accept="image/png,image/jpeg,image/webp" class="input" style="padding:7px">
                <span id="avatar-status" class="text-xs text-muted"></span>
              </div>
            </div>
            <label class="flex items-center gap-2 text-sm mb-4" style="cursor:pointer;align-items:flex-start">
              <input type="checkbox" name="acceptTerms" required style="margin-top:4px">
              <span>I agree to the <a href="/about" style="color:var(--brand);font-weight:600" data-link>Terms & Conditions</a> and peer-learning community guidelines.</span>
            </label>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%">Create account</button>
          </form>
          <p class="text-sm text-muted mt-6" style="text-align:center">
            Already have an account? <a href="/login" class="font-semibold" style="color:var(--brand)" data-link>Sign in</a>
          </p>
        </div>
      </div>
    </div>
  `;

  bindPasswordToggles(main);
  const feedback = main.querySelector("#auth-feedback");
  const avatarStatus = main.querySelector("#avatar-status");

  main.querySelector("#reg-avatar").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    avatarStatus.textContent = "Uploading…";
    try {
      const res = await api.upload(file);
      uploadedAvatar = res.url;
      avatarStatus.textContent = "Uploaded";
    } catch (err) {
      avatarStatus.textContent = "";
      feedback.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    }
  });

  main.querySelector("#register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    feedback.innerHTML = "";
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const res = await api.post("/api/auth/register", {
        fullName: form.fullName.value.trim(),
        email: form.email.value.trim(),
        password: form.password.value,
        confirmPassword: form.confirmPassword.value,
        avatarUrl: uploadedAvatar,
        acceptTerms: form.acceptTerms.checked,
      });
      setState({ user: { ...res.user, skills: [] }, unreadNotifications: 1, unreadMessages: 0 });
      toast("Account created! Complete your skills profile to unlock matches.", "success");
      navigate("/dashboard");
    } catch (err) {
      feedback.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  });
}

export function renderForgotPassword(main, navigate) {
  main.innerHTML = `
    <div class="auth-shell">
      ${authAside()}
      <div class="auth-panel">
        <div class="auth-box">
          <h1>Reset your password</h1>
          <p class="mt-2 mb-6">Enter your email to generate a secure password reset token.</p>
          <div id="forgot-feedback"></div>
          <form id="forgot-form">
            <div class="field">
              <label for="fg-email">Account email</label>
              <input id="fg-email" name="email" type="email" class="input" placeholder="you@example.com" required>
            </div>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%">Request reset token</button>
          </form>
          <div id="reset-section" class="mt-6" style="display:none;padding-top:20px;border-top:1px solid var(--border)">
            <h3 class="mb-3">Set new password</h3>
            <form id="reset-form">
              <div class="field">
                <label for="rs-token">Reset token</label>
                <input id="rs-token" name="token" class="input" required>
              </div>
              <div class="field">
                <label for="rs-password">New password</label>
                <input id="rs-password" name="password" type="password" class="input" placeholder="8+ chars, letter & number" required>
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%">Update password</button>
            </form>
          </div>
          <p class="text-sm text-muted mt-6" style="text-align:center">
            <a href="/login" style="color:var(--brand);font-weight:600" data-link>← Back to sign in</a>
          </p>
        </div>
      </div>
    </div>
  `;

  const fb = main.querySelector("#forgot-feedback");
  main.querySelector("#forgot-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    fb.innerHTML = "";
    try {
      const res = await api.post("/api/auth/forgot-password", { email: e.target.email.value.trim() });
      fb.innerHTML = `<div class="form-success">${esc(res.message)}${res.devNote ? `<br><small>${esc(res.devNote)}</small>` : ""}</div>`;
      const sec = main.querySelector("#reset-section");
      sec.style.display = "block";
      if (res.resetToken) main.querySelector("#rs-token").value = res.resetToken;
    } catch (err) {
      fb.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    }
  });

  main.querySelector("#reset-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/api/auth/reset-password", {
        token: e.target.token.value.trim(),
        password: e.target.password.value,
      });
      toast(res.message, "success");
      navigate("/login");
    } catch (err) {
      fb.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    }
  });
}
