"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { EXERCISE_GROUPS } from "@/content/exercises";
import { cx } from "./ui";
import { Check, Close } from "./icons";

// Gym shorthand people type into the search.
const ALIASES: Record<string, string> = { db: "dumbbell", bb: "barbell", ohp: "overhead press", rdl: "romanian deadlift", sldl: "stiff leg deadlift", bss: "bulgarian split squat", kb: "kettlebell" };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9°]+/g, " ").trim();

function matches(name: string, query: string): boolean {
  const n = ` ${norm(name)} `;
  return norm(query)
    .split(" ")
    .filter(Boolean)
    .every((t) => n.includes(t) || (ALIASES[t] !== undefined && n.includes(ALIASES[t])));
}

/** Bottom sheet for choosing an exercise from the list, with search, or typing one that isn't there. */
export function ExercisePicker({
  open,
  current,
  yours,
  onPick,
  onClose,
}: {
  open: boolean;
  current: string;
  yours: string[];
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("All");
  // The list is only built once the sheet is first opened, and kept so it can slide away.
  const [built, setBuilt] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setQuery("");
      setGroup("All");
      setBuilt(true);
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const groups = useMemo(() => (yours.length ? [{ group: "Yours", names: yours }, ...EXERCISE_GROUPS] : EXERCISE_GROUPS), [yours]);
  const q = query.trim();
  const shown = useMemo(() => {
    if (q) {
      const seen = new Set<string>();
      const hits = groups.flatMap((g) => g.names).filter((n) => matches(n, q) && !seen.has(n) && seen.add(n));
      return [{ group: `${hits.length} found`, names: hits }];
    }
    return group === "All" ? groups : groups.filter((g) => g.group === group);
  }, [groups, group, q]);
  const exact = q && groups.some((g) => g.names.some((n) => norm(n) === norm(q)));

  const pick = (name: string) => {
    onPick(name);
    onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-label="Choose exercise"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cx(
        "sheet m-0 mt-auto h-[88dvh] max-h-none w-full max-w-none rounded-t-3xl border border-line bg-char p-0 text-bone backdrop:bg-black/70",
        "sm:m-auto sm:h-[80dvh] sm:max-w-md sm:rounded-3xl",
      )}
    >
      {built && (
        <div className="safe-bottom flex h-full flex-col">
          <div className="shrink-0 px-5 pt-3">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-2xl uppercase">Choose exercise</h2>
              <button type="button" onClick={onClose} className="flex min-h-11 min-w-11 items-center justify-center text-mute" aria-label="Close">
                <Close />
              </button>
            </div>
            <input
              type="search"
              className="field"
              placeholder="Search, or type your own"
              aria-label="Search exercises"
              enterKeyHint="done"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const first = shown[0]?.names[0];
                if (q && !exact && !first) pick(q);
                else if (first && q) pick(first);
              }}
            />
            {!q && (
              <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Muscle group">
                {["All", ...groups.map((g) => g.group)].map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={group === g}
                    onClick={() => setGroup(g)}
                    className={cx(
                      "press min-h-10 shrink-0 rounded-full border px-3.5 text-sm font-semibold",
                      group === g ? "border-gold bg-gold text-ink" : "border-line bg-ink text-mute",
                    )}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
            {q && !exact && (
              <button type="button" onClick={() => pick(q)} className="press mb-2 flex min-h-12 w-full items-center rounded-xl border border-gold/70 px-4 text-left font-semibold text-gold">
                Use “{q}”
              </button>
            )}
            {shown.map((g) => (
              <section key={g.group} className="mb-3">
                <h3 className="eyebrow sticky top-0 z-10 bg-char py-2">{g.group}</h3>
                {g.names.length === 0 ? (
                  <p className="py-2 text-sm text-mute">Nothing in the list matches. Tap “Use” above to add it as typed.</p>
                ) : (
                  <ul className="divide-y divide-line/60">
                    {g.names.map((n) => (
                      <li key={n}>
                        <button
                          type="button"
                          onClick={() => pick(n)}
                          className={cx("flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left", n === current ? "font-semibold text-gold" : "text-bone")}
                        >
                          <span className="[overflow-wrap:anywhere]">{n}</span>
                          {n === current && (
                            <>
                              <Check size={18} />
                              <span className="sr-only">current</span>
                            </>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </dialog>
  );
}
