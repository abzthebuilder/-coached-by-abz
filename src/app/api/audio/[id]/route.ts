import { db } from "@/lib/db";
import { canAccessClient, getCurrentUser } from "@/lib/auth";
import { getObject } from "@/lib/storage";
import { audioMime } from "@/lib/audio";

// Private voice notes (check-in replies "r_<id>", messages "m_<id>"). Only the client and their coach can
// play them; anyone else gets the same 404 as one that doesn't exist. Supports byte ranges, which iPhones
// need before they'll play audio.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const user = await getCurrentUser();
  if (!user) return notFound();
  const { id } = await params;
  const [kind, rowId] = [id.slice(0, 2), id.slice(2)];
  let clientId: string | undefined, key: string | null | undefined;
  if (kind === "r_") {
    const r = await db.checkInReply.findUnique({ where: { id: rowId }, select: { audioKey: true, checkIn: { select: { clientId: true } } } });
    clientId = r?.checkIn.clientId;
    key = r?.audioKey;
  } else if (kind === "m_") {
    const m = await db.directMessage.findUnique({ where: { id: rowId }, select: { audioKey: true, clientId: true } });
    clientId = m?.clientId;
    key = m?.audioKey;
  }
  if (!clientId || !key || !(await canAccessClient(user, clientId))) return notFound();
  const body = await getObject(key);
  if (!body) return notFound();

  const headers: Record<string, string> = {
    "Content-Type": audioMime(key),
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const size = body.length;
    let start = range[1] ? Number(range[1]) : size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end || start >= size)
      return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
    return new Response(new Uint8Array(body.subarray(start, end + 1)), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(new Uint8Array(body), { headers: { ...headers, "Content-Length": String(body.length) } });
}
