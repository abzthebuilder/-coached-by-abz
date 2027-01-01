import { results } from "@/content/site";
import { GymPhoto, hasPhoto } from "./site-chrome";
import { H2 } from "./site-sections";
import { cx } from "@/lib/cx";

/** Real client results, with their permission. Hidden until some are added in src/content/site.ts. */
export function ResultsSection({ className }: { className?: string }) {
  if (results.length === 0) return null;
  return (
    <section className={cx("mx-auto max-w-6xl px-4 py-16 md:py-24", className)} aria-labelledby="results-heading">
      <p className="eyebrow">Client results</p>
      <h2 id="results-heading" className={cx(H2, "mt-2 max-w-2xl")}>
        Real people, real progress
      </h2>
      <ul className="reveal mt-10 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
        {results.map((r) => (
          <li key={`${r.name}-${r.detail}`} className="border-t border-line pt-6">
            {r.photo && hasPhoto(r.photo) && <GymPhoto photo={r.photo} className="mb-5 aspect-[4/5]" sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" />}
            <blockquote className="text-lg leading-relaxed text-bone">&ldquo;{r.quote}&rdquo;</blockquote>
            <p className="mt-4 font-semibold text-gold">
              {r.name}
              <span className="font-normal text-mute"> · {r.detail}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
