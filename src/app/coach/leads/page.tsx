import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDay } from "@/lib/dates";
import { BUDGET, GOALS, labelFor } from "@/content/apply";
import { budgetFit } from "@/content/packages";
import { programShortName } from "@/content/programs";
import { getSiteLinks } from "@/lib/settings";
import { healthYeses } from "@/components/lead-answers";
import { Badge, Card, Empty, PageHeader, TabNav, cx, plural } from "@/components/ui";
import { Glide } from "@/components/motion/glide";

export const metadata = { title: "Leads" };

const TABS = [
  { key: "NEW", label: "New" },
  { key: "CONTACTED", label: "Contacted" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "DECLINED", label: "Declined" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function Leads({ searchParams }: { searchParams: Promise<{ status?: string; deleted?: string; budget?: string }> }) {
  const coach = await requireCoach();
  const sp = await searchParams;
  const status: Tab = TABS.some((t) => t.key === sp.status) ? (sp.status as Tab) : "NEW";
  const budget = sp.budget === "in" || sp.budget === "below" ? sp.budget : "all";
  // Keys of the budget answers below your cheapest package.
  const belowKeys = BUDGET.filter((b) => budgetFit(b.key)?.below).map((b) => b.key);
  const [counts, leads, links] = await Promise.all([
    db.lead.groupBy({ by: ["status"], where: { coachId: coach.id }, _count: true }),
    db.lead.findMany({
      where: {
        coachId: coach.id,
        status,
        ...(budget === "in" ? { budget: { notIn: belowKeys } } : budget === "below" ? { budget: { in: belowKeys } } : {}),
      },
      orderBy: { createdAt: "desc" },
    }),
    getSiteLinks(),
  ]);
  const count = (s: Tab) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Applications" title="Leads">
        People who&apos;ve applied for online coaching on your site.
      </PageHeader>
      {sp.deleted && (
        <div role="status" className="rounded-xl bg-gold/10 p-3 text-sm text-gold">
          Application deleted.
        </div>
      )}
      {links.applyMode === "tally" && (
        <div className="rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-warn">
          Your Apply buttons currently go to Tally, so new applications won&apos;t appear here. Change it in{" "}
          <Link href="/coach/settings" className="underline">
            Settings
          </Link>
          .
        </div>
      )}
      <TabNav
        label="Lead status"
        items={TABS.map((t) => ({
          href: `/coach/leads?status=${t.key}`,
          current: status === t.key,
          label: (
            <>
              {t.label}
              <span
                className={cx(
                  "rounded-full px-2 text-xs",
                  status === t.key ? "bg-ink/15 text-ink" : t.key === "NEW" && count("NEW") ? "bg-gold text-ink" : "bg-char-3 text-mute",
                )}
              >
                {count(t.key)}
              </span>
            </>
          ),
        }))}
      />
      <Glide as="nav" aria-label="Budget" className="flex flex-wrap gap-2" pillClassName="rounded-full bg-gold">
        {(
          [
            ["all", "All"],
            ["in", "In budget"],
            ["below", "Below your prices"],
          ] as const
        ).map(([k, label]) => (
          <Link
            key={k}
            href={`/coach/leads?status=${status}${k === "all" ? "" : `&budget=${k}`}`}
            aria-current={budget === k ? "page" : undefined}
            className={cx(
              "press flex min-h-11 items-center whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold",
              budget === k ? "border-gold bg-gold text-ink" : "border-line text-mute",
            )}
          >
            {label}
          </Link>
        ))}
      </Glide>
      {leads.length === 0 ? (
        <Empty>
          {budget !== "all" ? "No applications match this filter." : status === "NEW" ? "No new applications. They'll appear here as soon as someone applies." : "Nothing here."}
        </Empty>
      ) : (
        <Card className="p-0 sm:p-0">
          <ul className="divide-y divide-line/60">
            {leads.map((l) => {
              const flags = healthYeses(l).length;
              const fit = budgetFit(l.budget);
              return (
                <li key={l.id}>
                  <Link href={`/coach/leads/${l.id}`} className={cx("flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3 hover:bg-char-2 sm:px-5", fit?.below && "opacity-60")}>
                    <div className="min-w-0 flex-1 basis-52">
                      <div className="font-semibold [overflow-wrap:anywhere]">{l.name}</div>
                      <div className="text-xs text-mute">
                        {[
                          labelFor(GOALS, l.goal),
                          l.daysPerWeek ? `${plural(l.daysPerWeek, "day")}/week` : null,
                          `applied ${fmtDay(l.createdAt.toISOString().slice(0, 10))}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {(l.budget || programShortName(l.program)) && (
                        <div className="mt-0.5 text-sm font-semibold">
                          {programShortName(l.program) && <span className="text-gold">{programShortName(l.program)}</span>}
                          {programShortName(l.program) && l.budget && <span className="text-mute"> · </span>}
                          {l.budget && labelFor(BUDGET, l.budget)}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {fit && <Badge tone={fit.below ? "neutral" : "gold"}>{fit.below ? "Below price" : "In budget"}</Badge>}
                      {flags > 0 && <Badge tone="warn">Health: {flags} yes</Badge>}
                      {l.clientId && <Badge tone="gold">Client</Badge>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <p className="text-xs text-faint">Applications that don&apos;t become clients are deleted automatically after 12 months.</p>
    </div>
  );
}
