import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { looksLikeJpeg, PHOTO_LIMIT_PER_DAY } from "@/lib/food-photo";
import { analyseFoodPhoto, photoLoggingEnabled } from "@/lib/food-photo-ai";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_BYTES = 3 * 1024 * 1024; // the browser shrinks photos to well under this first

// Works out the foods in a photo for the logged-in client. The photo is passed on and never stored.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CLIENT" || !user.clientProfile || !photoLoggingEnabled())
    return Response.json({ status: "error", message: "Not found" }, { status: 404 });
  const clientId = user.clientProfile.id;
  const error = (message: string, status = 400) => Response.json({ status: "error", message }, { status });

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return error("That photo didn't come through. Try again.");
  }
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return error("Take or choose a photo first.");
  if (file.size > MAX_BYTES) return error("That photo is too big. Try taking it again.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikeJpeg(bytes)) return error("That photo couldn't be read. Try taking it again.");
  const note = String(fd.get("note") ?? "").replace(/\s+/g, " ").trim().slice(0, 200);

  const since = new Date(Date.now() - DAY_MS);
  const used = await db.foodPhotoScan.count({ where: { clientId, createdAt: { gte: since } } });
  if (used >= PHOTO_LIMIT_PER_DAY)
    return error(`You've used photo logging ${PHOTO_LIMIT_PER_DAY} times in the last 24 hours. Search or scan barcodes for now.`, 429);
  await db.$transaction([
    db.foodPhotoScan.deleteMany({ where: { clientId, createdAt: { lt: new Date(Date.now() - 2 * DAY_MS) } } }),
    db.foodPhotoScan.create({ data: { clientId } }),
  ]);

  const result = await analyseFoodPhoto(bytes, note);
  return Response.json(result, { status: result.status === "error" ? 502 : 200, headers: { "Cache-Control": "private, no-store" } });
}
