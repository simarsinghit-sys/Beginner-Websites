import { api } from "../api.js";
import { icon } from "../icons.js";
import { state } from "../store.js";
import { avatarHtml, emptyStateHtml, esc, toast } from "../ui.js";
import { dashSidebar } from "./dashboard.js";

export async function renderMessages(main, navigate, query) {
  if (!state.user) return navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  let activePartnerId = query.get("with") || "";

  main.innerHTML = `
    <div class="dash-shell">
      ${dashSidebar("messages")}
      <div class="dash-main">
        <div class="mb-4">
          <h1 style="font-size:1.9rem">Messages</h1>
          <p class="text-sm text-muted">Coordinate learning schedules and exchange resources with your SkillSwap peers.</p>
        </div>
        <div class="card chat-shell">
          <div class="chat-list" id="chat-list"></div>
          <div class="chat-panel" id="chat-panel">
            <div style="margin:auto;text-align:center;padding:30px">
              <p class="text-muted text-sm">Select a conversation to start messaging.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const listEl = main.querySelector("#chat-list");
  const panelEl = main.querySelector("#chat-panel");

  const loadThread = async (partnerId) => {
    activePartnerId = partnerId;
    try {
      const { partner, messages } = await api.get(`/api/messages/${encodeURIComponent(partnerId)}`);
      panelEl.innerHTML = `
        <div class="flex items-center gap-3" style="padding:14px 18px;border-bottom:1px solid var(--border)">
          ${avatarHtml(partner, "avatar-sm")}
          <div>
            <a href="/users/${esc(partner.id)}" class="text-sm font-semibold" data-link>${esc(partner.full_name)}</a>
            <div class="text-xs text-muted">${esc(partner.headline || "")}</div>
          </div>
        </div>
        <div class="chat-messages" id="chat-msgs">
          ${messages.length ? messages.map((m) => `
            <div class="bubble ${m.sender_id === state.user.id ? "mine" : "theirs"}">${esc(m.body)}</div>
          `).join("") : `<p class="text-xs text-muted" style="margin:auto">Say hello to start your learning exchange!</p>`}
        </div>
        <form class="chat-composer" id="chat-form">
          <input name="body" class="input" placeholder="Write a message..." autocomplete="off" required>
          <button type="submit" class="btn btn-primary">${icon("send", 15)} Send</button>
        </form>
      `;
      const box = panelEl.querySelector("#chat-msgs");
      box.scrollTop = box.scrollHeight;
      panelEl.querySelector("#chat-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = e.target.body.value.trim();
        if (!text) return;
        try {
          await api.post("/api/messages", { recipientId: partnerId, body: text });
          e.target.body.value = "";
          await loadThread(partnerId);
          await loadConversations();
        } catch (err) { toast(err.message, "error"); }
      });
    } catch (err) {
      panelEl.innerHTML = `<div class="form-error" style="margin:20px">${esc(err.message)}</div>`;
    }
  };

  const loadConversations = async () => {
    const { conversations } = await api.get("/api/messages/conversations");
    if (!conversations.length && !activePartnerId) {
      listEl.innerHTML = `<div style="padding:18px" class="text-xs text-muted">No conversations yet. Start one from a member profile or active exchange.</div>`;
      panelEl.innerHTML = `<div style="margin:auto;padding:24px">${emptyStateHtml({
        iconName: "message",
        title: "No messages yet",
        body: "Connect with members in the Skill Exchange Marketplace to coordinate your first swap.",
        ctaHtml: `<a href="/marketplace" class="btn btn-primary btn-sm" data-link>Open Marketplace</a>`,
      })}</div>`;
      return;
    }

    listEl.innerHTML = conversations.map((c) => `
      <button type="button" class="chat-item ${c.user.id === activePartnerId ? "active" : ""}" data-partner="${esc(c.user.id)}">
        ${avatarHtml(c.user, "avatar-sm")}
        <div style="flex:1;min-width:0">
          <div class="flex justify-between items-center">
            <span class="text-sm font-semibold">${esc(c.user.full_name)}</span>
            ${c.unread_count ? `<span class="badge badge-brand">${esc(c.unread_count)}</span>` : ""}
          </div>
          <div class="text-xs text-muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.last_message?.body || "")}</div>
        </div>
      </button>
    `).join("");

    listEl.querySelectorAll("[data-partner]").forEach((btn) => {
      btn.addEventListener("click", () => {
        listEl.querySelectorAll("[data-partner]").forEach((b) => b.classList.toggle("active", b === btn));
        loadThread(btn.dataset.partner);
      });
    });

    if (!activePartnerId && conversations.length) {
      activePartnerId = conversations[0].user.id;
      listEl.querySelector(`[data-partner="${activePartnerId}"]`)?.classList.add("active");
    }
  };

  await loadConversations();
  if (activePartnerId) await loadThread(activePartnerId);
}
