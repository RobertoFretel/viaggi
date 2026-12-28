import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";

export const UPLOADS_DIR = resolve(process.env.UPLOADS_DIR ?? "uploads");
export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB ?? 15);
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export const ALLOWED_MIME_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]);

const MIME_EXTENSIONS: ReadonlyMap<string, string> = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
  ["image/avif", ".avif"],
  ["image/heic", ".heic"],
  ["image/heif", ".heif"],
  ["application/pdf", ".pdf"],
  ["application/msword", ".doc"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx"],
  ["application/vnd.ms-excel", ".xls"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx"],
  ["text/plain", ".txt"],
]);

const EXTENSION_MIME_TYPES: ReadonlyMap<string, string> = new Map(
  [...MIME_EXTENSIONS].map(([mime, ext]) => [ext, mime] as const),
);

mkdirSync(UPLOADS_DIR, { recursive: true });

export interface StoredFile {
  url: string;
  mimeType: string;
}

export function isAllowedUpload(file: File): boolean {
  return ALLOWED_MIME_TYPES.has(file.type);
}

export async function saveUpload(file: File): Promise<StoredFile> {
  const extension = MIME_EXTENSIONS.get(file.type) ?? extname(file.name).toLowerCase();
  const name = `${randomUUID()}${extension}`;
  await Bun.write(join(UPLOADS_DIR, name), file);
  return { url: `/uploads/${name}`, mimeType: file.type };
}

export async function serveUpload(pathname: string): Promise<Response> {
  const name = basename(pathname);
  if (!name || name.includes("..")) {
    return new Response("Not found", { status: 404 });
  }
  const file = Bun.file(join(UPLOADS_DIR, name));
  if (!(await file.exists())) {
    return new Response("Not found", { status: 404 });
  }
  const mimeType = EXTENSION_MIME_TYPES.get(extname(name).toLowerCase()) ?? "application/octet-stream";
  return new Response(file, {
    headers: {
      "Content-Type": mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}