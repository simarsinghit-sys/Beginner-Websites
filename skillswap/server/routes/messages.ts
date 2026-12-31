import { randomUUID } from "node:crypto";
import { getDb } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";
import { cleanOptionalString, cleanString } from "../utils/validation.ts";

export function registerMessageRoutes(router: Router): void {
  router.get("/api/messages/conversations", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const partners = db
      .prepare(`
        SELECT DISTINCT
          CASE WHEN sender_id = ? THEN recipient_id ELSE sender_id END as partner_id
        FROM messages
        WHERE sender_id = ? OR recipient_id = ?
      `)
      .all(me.id, me.id, me.id) as Array<{ partner_id: string }>;

    const conversations = partners
      .map(({ partner_id }) => {
        const user = db
          .prepare("SELECT id, full_name, headline, avatar_url FROM users WHERE id = ?")
          .get(partner_id) as Record<string, unknown> | undefined;
        if (!user) return null;
        const lastMsg = db
          .prepare(`
            SELECT body, created_at, sender_id FROM messages
            WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
            ORDER BY created_at DESC LIMIT 1
          `)
          .get(me.id, partner_id, partner_id, me.id);
        const unread = (db
          .prepare("SELECT COUNT(*) as c FROM messages WHERE sender_id = ? AND recipient_id = ? AND is_read = 0")
          .get(partner_id, me.id) as { c: number }).c;
        return { user, last_message: lastMsg, unread_count: unread };
      })
      .filter(Boolean)
      .sort((a, b) => {
        const ta = String((a as { last_message?: { created_at?: string } }).last_message?.created_at || "");
        const tb = String((b as { last_message?: { created_at?: string } }).last_message?.created_at || "");
        return tb.localeCompare(ta);
      });

    return jsonResponse({ conversations });
  });

  router.get("/api/messages/:partnerId", (ctx) => {
    const me = requireAuth(ctx);
    const partnerId = ctx.params.partnerId;
    const db = getDb();
    const partner = db.prepare("SELECT id, full_name, headline, avatar_url FROM users WHERE id = ?").get(partnerId);
    if (!partner) throw new HttpError(404, "User not found.");

    db.prepare("UPDATE messages SET is_read = 1 WHERE sender_id = ? AND recipient_id = ? AND is_read = 0").run(partnerId, me.id);
    const messages = db
      .prepare(`
        SELECT id, sender_id, recipient_id, exchange_request_id, body, is_read, created_at
        FROM messages
        WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
        ORDER BY created_at ASC
        LIMIT 200
      `)
      .all(me.id, partnerId, partnerId, me.id);

    return jsonResponse({ partner, messages });
  });

  router.post("/api/messages", async (ctx) => {
    const me = requireAuth(ctx);
    const body = await ctx.json();
    const recipientId = cleanString(body.recipient_id ?? body.recipientId, 80);
    const exchangeId = cleanOptionalString(body.exchange_request_id ?? body.exchangeRequestId, 80);
    const text = cleanString(body.body ?? body.text, 2000);
    if (!recipientId || recipientId === me.id) throw new HttpError(400, "Invalid message recipient.");
    if (!text) throw new HttpError(400, "Message cannot be empty.");

    const db = getDb();
    const recipient = db.prepare("SELECT id FROM users WHERE id = ?").get(recipientId);
    if (!recipient) throw new HttpError(404, "Recipient not found.");

    const id = `msg-${randomUUID()}`;
    db.prepare("INSERT INTO messages (id, sender_id, recipient_id, exchange_request_id, body) VALUES (?, ?, ?, ?, ?)")
      .run(id, me.id, recipientId, exchangeId, text);

    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, body, link_path)
      VALUES (?, ?, 'message', ?, ?, ?)
    `).run(`n-${randomUUID()}`, recipientId, `New message from ${me.full_name}`, text.slice(0, 100), `/messages?with=${me.id}`);

    const msg = db.prepare("SELECT * FROM messages WHERE id = ?").get(id);
    return jsonResponse({ message: msg }, 201);
  });
}
