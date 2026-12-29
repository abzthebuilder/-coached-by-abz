import { requireClient } from "@/lib/auth";
import { CheckInForm } from "@/components/checkin-form";
import { PageHeader, BackLink } from "@/components/ui";

export const metadata = { title: "Submit check-in" };

export default async function NewCheckIn() {
  const { profile } = await requireClient();
  return (
    <div>
      <BackLink href="/app/check-ins">Check-ins</BackLink>
      <PageHeader eyebrow={profile.checkInFrequency === "WEEKLY" ? "Weekly check-in" : "Monthly check-in"} title="How did it go?">
        Be honest. The more detail you give, the better I can help.
        <span className="mt-2 block text-sm text-faint">Only the 1–5 ratings are needed to send it. Everything else is up to you.</span>
      </PageHeader>
      <CheckInForm profileId={profile.id} />
    </div>
  );
}
