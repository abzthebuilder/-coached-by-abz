import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { db } from "@/lib/db";
import { unreadForCoach } from "@/lib/messages";
import { Mic } from "@/components/icons";
import { Card, Empty, PageHeader } from "@/components/ui";
import { cx } from "@/lib/cx";

export const metadata = { title: "Messages" };

const when = (d: Date, tz: string) => {
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: tz });
  return day(d) === day(new Date())
    ? d.toLocaleTimeString("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
      })
    : d.toLocaleDateString("en-GB", {
        timeZone: tz,
        day: "numeric",
        month: "short",
      });
};

/** Every client's private conversation, newest first. Clients you haven't messaged are listed after. */
export default async function MessagesInbox() {
  const coach = await requireCoach();
  const [clients, unread] = await Promise.all([
    db.clientProfile.findMany({
      where: { coachId: coach.id },
      select: {
        id: true,
        active: true,
        user: { select: { name: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            body: true,
            audioKey: true,
            createdAt: true,
            authorId: true,
          },
        },
      },
    }),
    unreadForCoach(coach.id),
  ]);
  const rows = clients
    .map((c) => ({
      ...c,
      last: c.messages[0] ?? null,
      unread: unread.get(c.id) ?? 0,
    }))
    .sort((a, b) => (b.last?.createdAt.getTime() ?? 0) - (a.last?.createdAt.getTime() ?? 0) || a.user.name.localeCompare(b.user.name));
  const started = rows.filter((r) => r.last);
  const notYet = rows.filter((r) => !r.last && r.active);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader eyebrow="Private" title="Messages">
        One-to-one conversations with each client. Only you and they can see them.
      </PageHeader>
      <Card>
        {started.length === 0 ? (
          <Empty>No conversations yet. Open a client below to send the first message.</Empty>
        ) : (
          <ul className="-my-1 divide-y divide-line/60">
            {started.map((r) => (
              <li key={r.id}>
                <Link href={`/coach/clients/${r.id}?view=messages`} className="flex min-h-16 items-center gap-3 py-3">
                  <span className={cx("h-2.5 w-2.5 shrink-0 rounded-full", r.unread ? "bg-gold" : "bg-transparent")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={cx("min-w-0 [overflow-wrap:anywhere]", r.unread ? "font-bold" : "font-semibold")}>{r.user.name}</span>
                      <span className="shrink-0 text-xs text-faint">{when(r.last!.createdAt, coach.timezone)}</span>
                    </span>
                    <span className={cx("block truncate text-sm", r.unread ? "text-bone" : "text-mute")}>
                      {r.last!.authorId === coach.id ? "You: " : ""}
                      {r.last!.audioKey && !r.last!.body ? (
                        <span className="inline-flex items-center gap-1">
                          <Mic size={14} />
                          Voice note
                        </span>
                      ) : (
                        r.last!.body
                      )}
                    </span>
                  </span>
                  {r.unread > 0 && (
                    <span className="shrink-0 rounded-full bg-gold px-2 text-xs font-bold leading-5 text-ink">
                      {r.unread}
                      <span className="sr-only"> new</span>
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {notYet.length > 0 && (
        <Card>
          <details open={notYet.length <= 8 || started.length === 0} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <h2 className="eyebrow">Start a conversation ({notYet.length})</h2>
              <span aria-hidden className="text-mute transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <ul className="mt-2 flex flex-wrap gap-2">
              {notYet.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/coach/clients/${r.id}?view=messages`}
                    className="press flex min-h-11 items-center rounded-full border border-line px-3.5 text-sm hover:border-gold/60"
                  >
                    {r.user.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </Card>
      )}
    </div>
  );
}
