"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cx } from "@/components/ui";

export type Point = { id: string | null; n: number; day: string; kg: number };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
const num = (v: number) => v.toLocaleString("en-GB", { maximumFractionDigits: 1 });
const name = (p: Point) => (p.n === 0 ? "Start" : `Check-in ${p.n}`);

const H = 160;
const PAD = { top: 28, right: 16, bottom: 12, left: 40 };

/**
 * Weight at each check-in: one thin gold line, this check-in highlighted. Below it, every point as a link
 * (the chart's readable version, and a way to open that check-in). Pointing at, tapping or sliding across the
 * chart, or focusing a link, shows that point's weight on the chart.
 */
export function CheckInWeightChart({ points, currentId, goalKg, hrefBase }: { points: Point[]; currentId: string; goalKg: number | null; hrefBase: string }) {
  const box = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLOListElement>(null);
  const [w, setW] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const current = points.findIndex((p) => p.id === currentId);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  // With many check-ins the row of links scrolls sideways: start with this check-in in view.
  useEffect(() => {
    const row = strip.current;
    const el = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && el) row.scrollLeft = el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2;
  }, [currentId]);

  const values = points.map((p) => p.kg).concat(goalKg != null ? [goalKg] : []);
  const top = Math.max(...values);
  const bottom = Math.min(...values);
  const span = Math.max(top - bottom, 2); // at least 2 kg tall, so small changes don't look dramatic
  const mid = (top + bottom) / 2;
  const lo = Math.floor(mid - span * 0.6);
  const hi0 = Math.ceil(mid + span * 0.6);
  const hi = (hi0 - lo) % 2 ? hi0 + 1 : hi0; // even, so the middle gridline is a whole number
  const innerW = Math.max(1, w - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  // When every label fits under its point (as columns), points sit in the middle of their column and the
  // labels line up beneath them. With more check-ins than that, the labels become a row that scrolls sideways.
  const n = points.length;
  const aligned = w > 0 && n * 84 <= innerW + PAD.left + PAD.right - 8;
  const x = (i: number) => (aligned ? PAD.left + ((i + 0.5) * innerW) / n : PAD.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW));
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * innerH;
  const shown = active ?? (current >= 0 ? current : null);

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - r.left - PAD.left) / innerW;
    const i = aligned ? Math.floor(rel * n) : Math.round(rel * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  };
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.kg).toFixed(1)}`).join(" ");

  return (
    <div>
      <div ref={box} aria-hidden>
        {w > 0 ? (
          <svg
            width={w}
            height={H}
            className="block touch-pan-y"
            onPointerDown={pick}
            onPointerMove={pick}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          >
            <text x={PAD.left - 8} y={11} textAnchor="end" className="fill-faint text-[11px]">
              kg
            </text>
            {[hi, (hi + lo) / 2, lo].map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={w - PAD.right} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
                <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" className="fill-faint text-[11px] tabular-nums">
                  {num(v)}
                </text>
              </g>
            ))}
            {goalKg != null && (
              <g>
                <line x1={PAD.left} x2={w - PAD.right} y1={y(goalKg)} y2={y(goalKg)} className="stroke-mute" strokeWidth={1} strokeDasharray="4 4" />
                <text x={w - PAD.right} y={y(goalKg) - 6} textAnchor="end" className="fill-mute text-[11px]">
                  Goal {num(goalKg)} kg
                </text>
              </g>
            )}
            {shown !== null && <line x1={x(shown)} x2={x(shown)} y1={PAD.top - 6} y2={H - PAD.bottom} className="stroke-line" strokeWidth={1} />}
            {points.length > 1 && <path d={line} fill="none" className="stroke-gold" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
            {/* A dot per check-in while there's room; with lots of them, just the line and the highlighted one. */}
            {points.map((p, i) =>
              i === shown || innerW / n >= 14 ? (
                <circle key={`${p.n}-${p.day}`} cx={x(i)} cy={y(p.kg)} r={i === shown ? 6 : 4} className={i === shown ? "fill-bone stroke-char" : "fill-gold stroke-char"} strokeWidth={2} />
              ) : null,
            )}
            {shown !== null && (
              <text
                x={Math.min(Math.max(x(shown), PAD.left + 30), w - PAD.right - 30)}
                y={Math.max(14, y(points[shown].kg) - 14)}
                textAnchor="middle"
                className="fill-bone text-[12px] font-semibold tabular-nums"
              >
                {num(points[shown].kg)} kg
              </text>
            )}
          </svg>
        ) : (
          <div style={{ height: H }} />
        )}
      </div>
      <ol
        ref={strip}
        aria-label="Weight at each check-in"
        className={cx("mt-2", aligned ? "grid gap-2" : "-mx-3 flex snap-x scroll-px-3 gap-2 overflow-x-auto px-3 pb-1 [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-12px),transparent)]")}
        style={aligned ? { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, paddingLeft: PAD.left, paddingRight: PAD.right } : undefined}
      >
        {points.map((p, i) => {
          const body = (
            <>
              <span className="block text-xs font-semibold">{name(p)}</span>
              <span className="block font-display text-lg leading-tight tabular-nums">{num(p.kg)} kg</span>
              <span className="block text-xs text-mute">{short(p.day)}</span>
            </>
          );
          const cls = cx(
            "block min-h-11 rounded-lg px-2 py-1.5",
            aligned ? "text-center" : "min-w-[5.5rem] snap-start text-left",
            i === current ? "bg-gold/15 ring-1 ring-gold/60" : i === active ? "bg-char-2" : "",
          );
          return (
            <li key={`${p.n}-${p.day}`} className={aligned ? "min-w-0" : "shrink-0"} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
              {p.id && i !== current ? (
                <Link href={hrefBase + p.id} className={cx(cls, "press hover:bg-char-2")} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                  {body}
                </Link>
              ) : (
                <div className={cls} aria-current={i === current ? "true" : undefined}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
