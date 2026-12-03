import Link from "next/link";
import { ApplyForm } from "@/components/apply-form";

export const metadata = {
  title: "Apply for online coaching",
  description: "Apply for online coaching with ABZ. Tell me about your goals and I'll get back to you personally.",
};

export default async function Apply({ searchParams }: { searchParams: Promise<{ sent?: string; program?: string }> }) {
  const { sent, program } = await searchParams;
  if (sent)
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="eyebrow mb-2">Application sent</div>
        <h1 className="font-display text-5xl uppercase leading-none">Thanks for applying</h1>
        <p className="mx-auto mt-5 max-w-md text-lg text-mute">
          I&apos;ll read your application and get back to you personally by email{" "}
          <span className="whitespace-nowrap">(or on Instagram, if you gave your username)</span>.
        </p>
        <Link href="/" className="mt-8 inline-flex min-h-12 items-center rounded-xl border border-line px-5 font-semibold">
          Back to the home page
        </Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="eyebrow mb-2">Online coaching</div>
      <h1 className="font-display text-5xl uppercase leading-none">Apply</h1>
      <p className="mt-4 text-lg text-mute">
        A few quick questions about you and your goals, one at a time. It takes about two minutes, and I read every application personally.
      </p>

      <div className="mt-8">
        <ApplyForm program={program} />
      </div>
    </div>
  );
}
