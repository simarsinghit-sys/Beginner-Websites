import { securityHeaders } from "./security.ts";

export interface RouteUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

export interface RouteContext {
  req: Request;
  url: URL;
  params: Record<string, string>;
  user: RouteUser | null;
  clientIp: string;
  json<T = Record<string, unknown>>(): Promise<T>;
}

export type RouteHandler = (ctx: RouteContext) => Response | Promise<Response>;

interface RouteEntry {
  method: string;
  regex: RegExp;
  keys: string[];
  handler: RouteHandler;
}

export class HttpError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  const headers = securityHeaders("application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.append(k, v);
    }
  }
  return new Response(JSON.stringify(data), { status, headers });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return jsonResponse({ error: err.message, details: err.details }, err.status);
  }
  console.error("[SkillSwap API Error]", err);
  return jsonResponse({ error: "An unexpected server error occurred." }, 500);
}

export class Router {
  private routes: RouteEntry[] = [];

  add(method: string, pattern: string, handler: RouteHandler): void {
    const keys: string[] = [];
    const regexStr = pattern
      .replace(/\/+$/, "")
      .replace(/:([a-zA-Z0-9_]+)/g, (_m, key) => {
        keys.push(key);
        return "([^/]+)";
      });
    this.routes.push({
      method: method.toUpperCase(),
      regex: new RegExp(`^${regexStr || "/"}$`),
      keys,
      handler,
    });
  }

  get(pattern: string, handler: RouteHandler): void {
    this.add("GET", pattern, handler);
  }
  post(pattern: string, handler: RouteHandler): void {
    this.add("POST", pattern, handler);
  }
  put(pattern: string, handler: RouteHandler): void {
    this.add("PUT", pattern, handler);
  }
  patch(pattern: string, handler: RouteHandler): void {
    this.add("PATCH", pattern, handler);
  }
  delete(pattern: string, handler: RouteHandler): void {
    this.add("DELETE", pattern, handler);
  }

  match(method: string, pathname: string): { handler: RouteHandler; params: Record<string, string> } | null {
    const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    const upper = method.toUpperCase();
    for (const r of this.routes) {
      if (r.method !== upper) continue;
      const m = normalized.match(r.regex);
      if (!m) continue;
      const params: Record<string, string> = {};
      r.keys.forEach((k, i) => {
        params[k] = decodeURIComponent(m[i + 1]);
      });
      return { handler: r.handler, params };
    }
    return null;
  }
}

export async function parseJsonBody<T = Record<string, unknown>>(req: Request): Promise<T> {
  const ct = req.headers.get("content-type") || "";
  if (!ct.includes("application/json")) {
    throw new HttpError(400, "Expected JSON request body.");
  }
  const text = await req.text();
  if (text.length > 1_000_000) {
    throw new HttpError(413, "Request payload is too large.");
  }
  try {
    return JSON.parse(text || "{}") as T;
  } catch {
    throw new HttpError(400, "Invalid JSON payload.");
  }
}
