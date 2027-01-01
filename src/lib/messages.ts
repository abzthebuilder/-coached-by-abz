import "server-only";
import { db } from "./db";

/** One message as the viewer sees it. */
export type DmView = {
  id: string;
  body: string;
  at: string;
  mine: boolean;
  fromCoach: boolean;
  audio: { url: string; seconds: number | null } | null;
  seen: boolean; // the other person has opened it
};
export type DmThread = { messages: DmView[]; hasEarlier: boolean };

const PAGE = 50;

/** The private thread between a client and their coach. Access must already be checked by the caller. */
export async function loadThread(clientId: string, viewerId: string, opts: { before?: Date } = {}): Promise<DmThread> {
  const rows = await db.directMessage.findMany({
    where: { clientId, ...(opts.before ? { createdAt: { lt: opts.before } } : {}) },
    orderBy: { createdAt: "desc" },
    take: PAGE + 1,
    include: { author: { select: { role: true } } },
  });
  const hasEarlier = rows.length > PAGE;
  return {
    hasEarlier,
    messages: rows
      .slice(0, PAGE)
      .reverse()
      .map((m) => ({
        id: m.id,
        body: m.body,
        at: m.createdAt.toISOString(),
        mine: m.authorId === viewerId,
        fromCoach: m.author.role === "COACH",
        audio: m.audioKey ? { url: `/api/audio/m_${m.id}`, seconds: m.audioSeconds } : null,
        seen: !!m.readAt,
      })),
  };
}

/** Marks the other person's messages as read now that the viewer has the thread open. */
export async function markThreadRead(clientId: string, viewerId: string) {
  await db.directMessage.updateMany({ where: { clientId, authorId: { not: viewerId }, readAt: null }, data: { readAt: new Date() } });
}

/** Messages from the coach the client hasn't opened yet. */
export function unreadForClient(clientId: string, clientUserId: string) {
  return db.directMessage.count({ where: { clientId, authorId: { not: clientUserId }, readAt: null } });
}

/** Unread messages from each of this coach's clients: Map of clientId → count. */
export async function unreadForCoach(coachId: string): Promise<Map<string, number>> {
  const rows = await db.directMessage.groupBy({
    by: ["clientId"],
    where: { client: { coachId }, author: { role: "CLIENT" }, readAt: null },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.clientId, r._count._all]));
}
