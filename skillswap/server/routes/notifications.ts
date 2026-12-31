import { getDb } from "../db/database.ts";
import { requireAuth } from "../middleware/auth.ts";
import { jsonResponse, Router } from "../utils/http.ts";

export function registerNotificationRoutes(router: Router): void {
  router.get("/api/notifications", (ctx) => {
    const me = requireAuth(ctx);
    const db = getDb();
    const notifications = db
      .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30")
      .all(me.id);
    const unread = (db
      .prepare("SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0")
      .get(me.id) as { c: number }).c;
    return jsonResponse({ notifications, unread });
  });

  router.post("/api/notifications/read-all", (ctx) => {
    const me = requireAuth(ctx);
    getDb().prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(me.id);
    return jsonResponse({ ok: true });
  });

  router.patch("/api/notifications/:id/read", (ctx) => {
    const me = requireAuth(ctx);
    getDb().prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(ctx.params.id, me.id);
    return jsonResponse({ ok: true });
  });
}
