import { canAccessClient, getCurrentUser } from "@/lib/auth";
import { loadThread, markThreadRead } from "@/lib/messages";

export const dynamic = "force-dynamic";

// The conversation polls this every few seconds. Only the client and their coach get anything back.
export async function GET(req: Request) {
  const notFound = () => Response.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const user = await getCurrentUser();
  if (!user) return notFound();
  const url = new URL(req.url);
  const clientId = user.role === "CLIENT" ? user.clientProfile?.id : url.searchParams.get("client");
  if (!clientId || !(await canAccessClient(user, clientId))) return notFound();
  const b = url.searchParams.get("before");
  const before = b && !Number.isNaN(Date.parse(b)) ? new Date(b) : undefined;
  const data = await loadThread(clientId, user.id, { before });
  if (!before) await markThreadRead(clientId, user.id);
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
