import { getDb } from "../db/database.ts";
import { parseCookies, SESSION_COOKIE, verifyJwt } from "../utils/security.ts";
import { HttpError, RouteContext, RouteUser } from "../utils/http.ts";

export function resolveUserFromRequest(req: Request): RouteUser | null {
  let token = "";
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.get("cookie"));
    token = cookies[SESSION_COOKIE] || "";
  }
  if (!token) return null;
  const payload = verifyJwt(token);
  if (!payload) return null;

  const db = getDb();
  const row = db
    .prepare("SELECT id, email, full_name, role FROM users WHERE id = ?")
    .get(payload.sub) as RouteUser | undefined;
  return row ?? null;
}

export function requireAuth(ctx: RouteContext): RouteUser {
  if (!ctx.user) {
    throw new HttpError(401, "Please sign in to continue.");
  }
  return ctx.user;
}
