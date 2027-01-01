import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { siteStats } from "@/lib/stats";
import { Card, Empty, PageHeader } from "@/components/ui";
import { DailyBars } from "@/components/daily-bars";

export const metadata = { title: "Website visitors" };

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-line/70 bg-char p-4">
      <div className="text-xs font-semibold text-mute">{label}</div>
      <div className="mt-1 font-display text-4xl leading-none tabular-nums">{value}</div>
      {note && <div className="mt-1 text-xs text-faint">{note}</div>}
    </div>
  );
}

/** Ranked list with a thin bar under each name: one colour, longest first. */
function Ranked({ rows, unit }: { rows: { key: string; label: string; n: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 [overflow-wrap:anywhere]">{r.label}</span>
            <span className="shrink-0 tabular-nums text-mute">
              {r.n.toLocaleString("en-GB")} <span className="sr-only">{unit}</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-char-2" aria-hidden>
            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, (r.n / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function WebsiteStats() {
  const coach = await requireCoach();
  const s = await siteStats(coach.id, 30);
  const rate = s.applyViews ? Math.round((Math.min(s.applications, s.applyViews) / s.applyViews) * 100) : null;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader eyebrow="Your website · last 30 days" title="Visitors">
        Counted without cookies. Nobody is tracked and nothing about who they are is stored, just which pages were viewed and where visits came from.
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Page views" value={s.total.toLocaleString("en-GB")} />
        <Tile label="Apply page views" value={s.applyViews.toLocaleString("en-GB")} />
        <Tile label="Applications" value={s.applications.toLocaleString("en-GB")} />
        <Tile label="Applied" value={rate === null ? "–" : `${rate}%`} note={rate === null ? "No Apply views yet" : "of Apply page views"} />
      </div>
      <Card>
        <h2 className="eyebrow mb-3">Page views per day</h2>
        {s.total ? <DailyBars days={s.days} /> : <Empty>No visits counted yet. They&apos;ll show here as people visit your website.</Empty>}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="eyebrow mb-3">Top pages</h2>
          {s.pages.length ? <Ranked unit="views" rows={s.pages.map((p) => ({ key: p.path, label: p.label, n: p.views }))} /> : <Empty>Nothing yet.</Empty>}
        </Card>
        <Card>
          <h2 className="eyebrow mb-3">Where visits came from</h2>
          {s.sources.length ? (
            <Ranked unit="visits" rows={s.sources.map((r) => ({ key: r.key, label: r.label, n: r.visits }))} />
          ) : (
            <Empty>Nothing yet.</Empty>
          )}
          <p className="mt-4 text-xs text-faint">Instagram&apos;s app sometimes hides where a visit came from, so some Instagram visits show as &ldquo;Typed in, bookmarks or apps&rdquo;.</p>
        </Card>
      </div>
      <p className="text-sm text-mute">
        Applications are counted from your{" "}
        <Link href="/coach/leads" className="text-gold underline underline-offset-4">
          Leads
        </Link>
        .
      </p>
    </div>
  );
}
