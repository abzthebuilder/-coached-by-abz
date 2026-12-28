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
      </PageHeader>
      <CheckInForm profileId={profile.id} />
    </div>
  );
}
