import { TERMS_UPDATED, healthDisclaimer, termsSections } from "@/content/terms";
import { LegalSections } from "@/components/legal-sections";

export const metadata = {
  title: "Terms and health disclaimer",
  description: "The terms for Coached by ABZ online coaching, and important health guidance.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 md:pt-20">
      <h1 className="heading text-5xl sm:text-6xl">Terms &amp; health disclaimer</h1>
      <p className="mt-4 text-lg text-mute">Please read these before you start coaching. They&apos;re written in plain English.</p>

      <section id="health" className="mt-10 rounded-2xl border border-gold/40 bg-gold/5 p-5">
        <h2 className="heading text-4xl sm:text-[2.75rem]">Health disclaimer</h2>
        <div className="mt-6">
          <LegalSections sections={healthDisclaimer} />
        </div>
      </section>

      <h2 className="mt-14 heading text-4xl sm:text-[2.75rem]">Terms of service</h2>
      <div className="mt-6">
        <LegalSections sections={termsSections} />
      </div>
      <p className="mt-12 border-t border-line/60 pt-6 text-sm text-faint">Last updated {TERMS_UPDATED}</p>
    </div>
  );
}
