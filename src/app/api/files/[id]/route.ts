import type { NextRequest } from "next/server";
import { isQuarantined } from "@/lib/flagReasons";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";
import { readFile } from "@/lib/services/storage";

/** Serves stored documents to care-team members, or to HSP2 holding the request's secure link token. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const doc = repo.documentById(id);
  if (!doc) return new Response("Not found", { status: 404 });

  const token = req.nextUrl.searchParams.get("t");
  const request = repo.requestById(doc.requestId);
  const viaLink = Boolean(token && request && request.token === token);
  const user = await currentUser();
  if (!viaLink && !repo.hasAccess(user.id, doc.patientId)) return new Response("Forbidden", { status: 403 });
  // Records flagged as the wrong patient are quarantined: nobody on the chart side can open them.
  if (!viaLink && doc.kind === "received" && request && isQuarantined(request)) {
    return new Response("These pages were flagged as belonging to a different patient and are quarantined.", { status: 410 });
  }

  const bytes = readFile(doc.storedName);
  if (!bytes) return new Response("File missing", { status: 404 });
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${doc.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
