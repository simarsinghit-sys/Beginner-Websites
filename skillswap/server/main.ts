import { extname, join, normalize, resolve } from "node:path";
import { HOST, PORT, PUBLIC_DIR, UPLOAD_DIR } from "./config.ts";
import { getDb } from "./db/database.ts";
import { seedIfEmpty } from "./db/seed.ts";
import { resolveUserFromRequest } from "./middleware/auth.ts";
import { errorResponse, HttpError, jsonResponse, parseJsonBody, Router } from "./utils/http.ts";
import { securityHeaders } from "./utils/security.ts";
import { registerAuthRoutes } from "./routes/auth.ts";
import { registerUserRoutes } from "./routes/users.ts";
import { registerCourseRoutes } from "./routes/courses.ts";
import { registerExchangeRoutes } from "./routes/exchanges.ts";
import { registerRoadmapRoutes } from "./routes/roadmaps.ts";
import { registerSessionRoutes } from "./routes/sessions.ts";
import { registerMessageRoutes } from "./routes/messages.ts";
import { registerNotificationRoutes } from "./routes/notifications.ts";
import { registerDashboardRoutes } from "./routes/dashboard.ts";
import { registerUploadRoutes } from "./routes/uploads.ts";

const MIME_MAP: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2",
};

export function createAppRouter(): Router {
  const router = new Router();
  router.get("/api/health", () => jsonResponse({ status: "ok", service: "SkillSwap API" }));
  registerAuthRoutes(router);
  registerUserRoutes(router);
  registerCourseRoutes(router);
  registerExchangeRoutes(router);
  registerRoadmapRoutes(router);
  registerSessionRoutes(router);
  registerMessageRoutes(router);
  registerNotificationRoutes(router);
  registerDashboardRoutes(router);
  registerUploadRoutes(router);
  return router;
}

async function serveSafeFile(baseDir: string, relativePath: string, cacheControl = "public, max-age=3600"): Promise<Response | null> {
  const cleanRel = normalize(relativePath).replace(/^(\.\.[/\\])+/, "").replace(/^[/\\]+/, "");
  const baseResolved = resolve(baseDir);
  const fullPath = resolve(join(baseResolved, cleanRel));
  if (!fullPath.startsWith(baseResolved)) return null;
  try {
    const stat = await Deno.stat(fullPath);
    if (!stat.isFile) return null;
    const data = await Deno.readFile(fullPath);
    const ext = extname(fullPath).toLowerCase();
    const headers = securityHeaders(MIME_MAP[ext] || "application/octet-stream");
    headers.set("Cache-Control", cacheControl);
    return new Response(data, { status: 200, headers });
  } catch {
    return null;
  }
}

export function createHandler(router = createAppRouter()) {
  return async (req: Request, info?: Deno.ServeHandlerInfo<Deno.NetAddr>): Promise<Response> => {
    const url = new URL(req.url);
    const pathname = url.pathname;

    // Handle API routes
    if (pathname.startsWith("/api/")) {
      const matched = router.match(req.method, pathname);
      if (!matched) {
        return jsonResponse({ error: `API endpoint not found: ${req.method} ${pathname}` }, 404);
      }
      try {
        const user = resolveUserFromRequest(req);
        const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || info?.remoteAddr?.hostname || "local";
        const ctx = {
          req,
          url,
          params: matched.params,
          user,
          clientIp,
          json: <T = Record<string, unknown>>() => parseJsonBody<T>(req),
        };
        return await matched.handler(ctx);
      } catch (err) {
        if (err instanceof HttpError) return errorResponse(err);
        return errorResponse(err);
      }
    }

    // Serve uploaded files safely
    if (pathname.startsWith("/uploads/")) {
      const file = await serveSafeFile(UPLOAD_DIR, pathname.slice("/uploads/".length), "public, max-age=86400");
      if (file) return file;
      return new Response("Not Found", { status: 404, headers: securityHeaders("text/plain") });
    }

    // Serve static assets from public/
    if (pathname !== "/" && extname(pathname)) {
      const file = await serveSafeFile(PUBLIC_DIR, pathname, pathname.startsWith("/assets/") ? "public, max-age=86400" : "no-cache");
      if (file) return file;
      return new Response("Not Found", { status: 404, headers: securityHeaders("text/plain") });
    }

    // SPA fallback to index.html
    const indexRes = await serveSafeFile(PUBLIC_DIR, "index.html", "no-cache");
    if (indexRes) return indexRes;
    return new Response("SkillSwap frontend missing", { status: 500 });
  };
}

if (import.meta.main) {
  getDb();
  seedIfEmpty();
  const router = createAppRouter();
  const handler = createHandler(router);
  console.log(`\n  SkillSwap is running at http://${HOST}:${PORT}\n`);
  Deno.serve({ hostname: HOST, port: PORT }, handler);
}
