import fs from "node:fs";
import path from "node:path";
import { UPLOAD_DIR } from "../db";
import { newId } from "../ids";

/** Local-disk file storage. Replace with S3/GCS or an EHR media API in production. */
export function saveFile(bytes: Uint8Array, filename: string): string {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const safe = filename.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
  const storedName = `${newId("f")}_${safe}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, storedName), bytes);
  return storedName;
}

export function readFile(storedName: string): Buffer | null {
  const full = path.join(UPLOAD_DIR, path.basename(storedName));
  return fs.existsSync(full) ? fs.readFileSync(full) : null;
}

export function guessMime(filename: string, fallback = "application/octet-stream"): string {
  const ext = filename.toLowerCase().split(".").pop();
  const map: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    heic: "image/heic",
    webp: "image/webp",
    gif: "image/gif",
  };
  return (ext && map[ext]) || fallback;
}
