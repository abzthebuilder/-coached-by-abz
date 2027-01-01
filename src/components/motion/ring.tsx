import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * A thin gold ring that fills to show progress (like Apple's activity rings). It fills from empty
 * when it first appears and slides to a new value when it changes. Glows softly once full.
 * Purely visual: put the numbers in the middle (children) or beside it.
 */
export function Ring({ value, max, size = 72, stroke = 7, children, className }: { value: number | null; max: number | null; size?: number; stroke?: number; children?: ReactNode; className?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value !== null && max ? Math.min(1, Math.max(0, value / max)) : 0;
  const full = pct >= 1;
  return (
    <div className={cx("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cx("-rotate-90", full && "ring-glow")} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-char-3)" strokeWidth={stroke} />
        {pct > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--color-gold)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            className="ring-fill"
            style={{ "--ring-c": c } as CSSProperties}
          />
        )}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>}
    </div>
  );
}
