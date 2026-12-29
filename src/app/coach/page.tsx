import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { db } from "@/lib/db";
import { roster, type RosterRow } from "@/lib/coach";
import { fmtDay, relativeDayInline } from "@/lib/dates";
import { createInviteAction, revokeInviteAction } from "@/app/actions/coach";
import { InviteForm } from "@/components/invite-form";
import { Badge, Card, CardTitle, Empty, PageHeader, plural } from "@/components/ui";
import { unreadForCoach } from "@/lib/messages";

export const metadata = { title: "Coach" };

function StatusBadge({ r }: { r: RosterRow }) {
  if (!r.active) return <Badge>Paused</Badge>;
  if (r.lastCheckIn && !r.lastCheckIn.replied) return <Badge tone="good">Needs reply</Badge>;
  if (r.status.state === "overdue") return <Badge tone="warn">Check-in overdue</Badge>;
  if (r.status.state === "due_today") return <Badge tone="gold">Due today</Badge>;
  return <Badge>Due {relativeDayInline(r.status.dueDay, r.today)}</Badge>;
}

export default async function CoachHome({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const coach = await requireCoach();
  const { deleted } = await searchParams;
  const newLeads = await db.lead.count({ where: { coachId: coach.id, status: "NEW" } });
  const [rows, invites, dms] = await Promise.all([
    roster(coach.id),
    db.authToken.findMany({ where: { coachId: coach.id, kind: "INVITE", usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
    unreadForCoach(coach.id),
  ]);
  const dmTotal = [...dms.values()].reduce((a, b) => a + b, 0);
  const active = rows.filter((r) => r.active);
  const needsReply = active.filter((r) => r.lastCheckIn && !r.lastCheckIn.replied).length;
  const due = active.filter((r) => r.status.state !== "upcoming").length;
  // Two clients with the same name: show their emails so you can tell them apart.
  const nameCount = new Map<string, number>();
  for (const r of rows) nameCount.set(r.name.trim().toLowerCase(), (nameCount.get(r.name.trim().toLowerCase()) ?? 0) + 1);
  const clash = (r: RosterRow) => (nameCount.get(r.name.trim().toLowerCase()) ?? 0) > 1;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={`Welcome back, ${coach.name.split(" ")[0]}`} title="Clients" />
      {newLeads > 0 && (
        <Link href="/coach/leads" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-gold/60 bg-gold/10 px-4">
          <span className="font-semibold text-gold">
            {plural(newLeads, "new application")}
          </span>
          <span className="text-sm text-gold">View →</span>
        </Link>
      )}
      {dmTotal > 0 && (
        <Link href="/coach/messages" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-gold/60 bg-gold/10 px-4">
          <span className="font-semibold text-gold">{plural(dmTotal, "new message")}</span>
          <span className="text-sm text-gold">Read →</span>
        </Link>
      )}
      {deleted && (
        <div role="status" className="rounded-xl bg-gold/10 p-3 text-sm text-gold">
          {deleted} and all their data have been permanently deleted.
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Active clients", active.length, false],
          ["Need a reply", needsReply, needsReply > 0],
          ["Check-ins due", due, due > 0],
        ].map(([l, v, hl]) => (
          <Card key={String(l)} className={hl ? "border-gold/60" : ""}>
            <div className="text-xs text-mute">{l}</div>
            <div className={`font-display tabular text-4xl ${hl ? "text-gold" : ""}`}>{v}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-0 sm:p-0">
          <div className="p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle title="Roster" />
          </div>
          {rows.length === 0 ? (
            <div className="p-4"><Empty>No clients yet. Create an invite link to add your first client.</Empty></div>
          ) : (
            <ul className="divide-y divide-line/60">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/coach/clients/${r.id}`} className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 hover:bg-char-2 sm:px-5">
                    <div className="min-w-0">
                      <div className="font-semibold [overflow-wrap:anywhere]">{r.name}</div>
                      {clash(r) && <div className="text-xs text-mute [overflow-wrap:anywhere]">{r.email}</div>}
                      <div className="text-xs text-mute">
                        {r.lastLogDay ? `Last log ${relativeDayInline(r.lastLogDay, r.today)}` : "Nothing logged yet"}
                        {r.lastCheckIn && ` · Check-in ${fmtDay(r.lastCheckIn.day)}`}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge r={r} />
                      {(dms.get(r.id) ?? 0) > 0 && <Badge tone="gold">New message</Badge>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-5">
          <Card id="invite" className="scroll-mt-20">
            <CardTitle eyebrow="Add a client" title="Invite" />
            <InviteForm action={createInviteAction} />
          </Card>
          {invites.length > 0 && (
            <Card>
              <CardTitle title="Pending invites" />
              <ul className="divide-y divide-line/60 text-sm">
                {invites.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <div className="font-semibold [overflow-wrap:anywhere]">{i.name}</div>
                      <div className="text-xs text-mute [overflow-wrap:anywhere]">{i.email} · expires {fmtDay(i.expiresAt.toISOString().slice(0, 10))}</div>
                    </div>
                    <form action={revokeInviteAction}>
                      <input type="hidden" name="id" value={i.id} />
                      <button className="min-h-10 text-xs text-warn">Revoke</button>
                    </form>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
