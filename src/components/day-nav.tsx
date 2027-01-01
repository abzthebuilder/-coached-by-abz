"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "./icons";

const arrow = "press flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-line bg-char text-bone hover:border-gold/60";

/**
 * "‹ Today · Wed 30 Dec ›". The arrows step a day; tapping the middle opens the phone's own date picker.
 * The date input sits invisibly over the label, so it works even where showPicker() doesn't.
 */
export function DayNav({ day, today, min, label, sub, prevHref, nextHref }: { day: string; today: string; min: string; label: string; sub: string; prevHref: string | null; nextHref: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  return (
    <nav aria-label="Day" className="flex items-center gap-2">
      {prevHref ? (
        <Link href={prevHref} className={arrow} aria-label="Previous day">
          <ChevronLeft />
        </Link>
      ) : (
        <span className="min-w-12" />
      )}
      <div className="relative flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-char px-3 active:bg-char-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
        <Calendar size={18} className="shrink-0 text-gold" />
        <span className="truncate text-[15px]" aria-hidden>
          <span className="font-semibold">{label}</span>
          {sub && <span className="text-mute"> · {sub}</span>}
        </span>
        <input
          ref={input}
          type="date"
          value={day}
          min={min}
          max={today}
          aria-label={`Choose a day. Showing ${label}${sub ? `, ${sub}` : ""}`}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 outline-none"
          onClick={() => {
            try {
              input.current?.showPicker?.();
            } catch {}
          }}
          onChange={(e) => {
            const v = e.target.value;
            if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= min && v <= today && v !== day) router.push(`/app/nutrition?day=${v}`);
          }}
        />
      </div>
      {nextHref ? (
        <Link href={nextHref} className={arrow} aria-label="Next day">
          <ChevronRight />
        </Link>
      ) : (
        <span className="min-w-12" />
      )}
    </nav>
  );
}
