import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { ALLOWED_DOC_TYPES, ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, UPLOAD_DIR } from "../config.ts";
import { requireAuth } from "../middleware/auth.ts";
import { HttpError, jsonResponse, Router } from "../utils/http.ts";

export function registerUploadRoutes(router: Router): void {
  router.post("/api/uploads", async (ctx) => {
    requireAuth(ctx);
    const ct = ctx.req.headers.get("content-type") || "";
    if (!ct.includes("multipart/form-data")) {
      throw new HttpError(400, "Expected multipart/form-data upload.");
    }
    const formData = await ctx.req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new HttpError(400, "No file provided.");
    }
    if (file.size === 0) throw new HttpError(400, "Uploaded file is empty.");
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new HttpError(413, "File exceeds the 8 MB limit.");
    }

    const ext = ALLOWED_IMAGE_TYPES.get(file.type) || ALLOWED_DOC_TYPES.get(file.type);
    if (!ext) {
      throw new HttpError(400, "Only PNG, JPEG, WebP, GIF images and PDF documents are allowed.");
    }

    Deno.mkdirSync(UPLOAD_DIR, { recursive: true });
    const filename = `${randomUUID()}${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    await Deno.writeFile(join(UPLOAD_DIR, filename), bytes);

    return jsonResponse({
      url: `/uploads/${filename}`,
      filename,
      originalName: file.name.slice(0, 120),
      mimeType: file.type,
      size: file.size,
    }, 201);
  });
}
