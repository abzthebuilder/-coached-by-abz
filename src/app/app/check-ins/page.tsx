import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { diffDays, fmtDay, relativeDay, todayIn, WEEKDAY_NAMES } from "@/lib/dates";
import { statusForProfile } from "@/lib/checkins";
import { Badge, ButtonLink, Card, Empty, PageHeader, cx } from "@/components/ui";
import { CoachAvatar } from "@/components/coach-avatar";

export const metadata = { title: "Check-ins" };

export default async function CheckIns({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { user, profile } = await requireClient();
  const sp = await searchParams;
  const today = todayIn(user.timezone);
  const [{ status }, list] = await Promise.all([
    statusForProfile(profile, today),
    db.checkIn.findMany({
      where: { clientId: profile.id },
      orderBy: { createdAt: "desc" },
      include: { replies: { select: { authorId: true }, orderBy: { createdAt: "desc" } } },
    }),
  ]);
  return (
    <div className="space-y-4">
      <PageHeader eyebrow={profile.checkInFrequency === "WEEKLY" ? "Weekly" : "Monthly"} title="Check-ins" />
      {sp.sent && (
        <section
          role="status"
          aria-labelledby="sent-title"
          className="flex items-start gap-4 rounded-3xl border border-gold/40 bg-char bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent_60%)] p-5"
        >
          <CoachAvatar size={52} className="ring-2" />
          <div className="min-w-0">
            <div className="eyebrow">Check-in sent</div>
            <h2 id="sent-title" className="font-display text-2xl uppercase leading-tight [overflow-wrap:anywhere]">
              Thanks, {user.name.trim().split(/\s+/)[0] || "there"}
            </h2>
            <p className="mt-1 text-sm text-mute">I&apos;ll read it properly and reply here. Keep going in the meantime.</p>
          </div>
        </section>
      )}
      <Card>
        <div className={cx("text-sm font-semibold", status.state === "overdue" ? "text-warn" : status.state === "due_today" ? "text-gold" : "text-mute")}>
          {status.state === "overdue" ? "Check-in overdue" : status.state === "due_today" ? "Check-in due today" : "Next check-in"}
        </div>
        <div className="font-display text-3xl uppercase leading-tight">
          {status.state === "overdue" ? `Due ${fmtDay(status.dueDay, { weekday: true })}` : relativeDay(status.dueDay, today)}
        </div>
        <div className="text-sm text-mute">
          {status.state === "overdue"
            ? `${-diffDays(status.dueDay, today)} ${-diffDays(status.dueDay, today) === 1 ? "day" : "days"} ago. Send it when you're ready.`
            : fmtDay(status.dueDay, { weekday: true })}
          {status.state !== "overdue" && profile.checkInFrequency === "WEEKLY" ? ` · every ${WEEKDAY_NAMES[profile.checkInWeekday]}` : ""}
        </div>
      </Card>
      {/* Not straight after sending one: "start early" would read as "send another". */}
      {!(sp.sent && status.state === "upcoming") && (
        <ButtonLink href="/app/check-ins/new" variant={status.state === "upcoming" ? "ghost" : "gold"} className="w-full">
          {status.state === "upcoming" ? "Start check-in early" : "Start check-in"}
        </ButtonLink>
      )}
      <section>
        <h2 className="mb-2 mt-6 font-display text-2xl uppercase">History</h2>
        {list.length === 0 ? (
          <Empty>Your check-ins and your coach&apos;s replies will appear here.</Empty>
        ) : (
          <ul className="space-y-2">
            {list.map((c) => {
              const coachReplied = c.replies.some((r) => r.authorId !== user.id);
              return (
                <li key={c.id}>
                  <Link href={`/app/check-ins/${c.id}`} className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-line/70 bg-char p-4">
                    <div>
                      <div className="font-semibold">{fmtDay(c.day, { weekday: true, year: true })}</div>
                      <div className="text-sm text-mute">
                        {c.type === "WEEKLY" ? "Weekly" : "Monthly"}
                        {c.bodyWeightKg !== null && ` · ${c.bodyWeightKg} kg`}
                      </div>
                    </div>
                    {coachReplied ? <Badge tone="gold">Coach replied</Badge> : <Badge>Awaiting reply</Badge>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
