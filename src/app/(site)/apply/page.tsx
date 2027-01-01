import Link from "next/link";
import { ApplyForm } from "@/components/apply-form";
import { IntakeStatus } from "@/components/site-sections";
import { getIntake } from "@/lib/settings";

export const metadata = {
  title: "Apply for online coaching",
  description: "Apply for online coaching with ABZ. Tell me about your goals and I'll get back to you personally.",
  alternates: { canonical: "/apply" },
};

export default async function Apply({ searchParams }: { searchParams: Promise<{ sent?: string; program?: string }> }) {
  const [{ sent, program }, intake] = await Promise.all([searchParams, getIntake()]);
  if (sent)
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="heading text-5xl sm:text-6xl">Thanks for applying</h1>
        <p className="mx-auto mt-5 max-w-md text-lg text-mute">
          {intake === "waitlist" && <>I&apos;m full right now, so you&apos;re on the waitlist. </>}
          I&apos;ll read your application and get back to you personally by email{" "}
          <span className="sm:whitespace-nowrap">(or on Instagram, if you gave your username)</span>
          {intake === "waitlist" ? " as soon as a spot opens." : "."}
        </p>
        <Link href="/" className="mt-8 inline-flex min-h-12 items-center rounded-xl border border-line px-5 font-semibold">
          Back to the home page
        </Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-10 md:pt-20">
      <IntakeStatus intake={intake} className="mb-4" />
      <h1 className="heading text-5xl sm:text-6xl">Apply for coaching</h1>
      <p className="mt-4 text-lg text-mute">
        A few quick questions about you and your goals. <strong className="font-semibold text-bone">It takes about two minutes</strong>, and I
        read every application personally.
        {intake === "waitlist" && <> I&apos;m full at the moment, so you&apos;ll join the waitlist and I&apos;ll message you as soon as a spot opens.</>}
      </p>

      <div className="mt-8">
        <ApplyForm program={program} />
      </div>
    </div>
  );
}
