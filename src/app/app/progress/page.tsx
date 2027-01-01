import { requireClient } from "@/lib/auth";
import { todayIn } from "@/lib/dates";
import { ProgressDashboard, asTab } from "@/components/progress/dashboard";
import { MeasurementForm, PhotoUploadForm } from "@/components/progress/forms";
import { deletePhotoAction } from "@/app/actions/client";
import { PageHeader } from "@/components/ui";
import { ShareWeek } from "@/components/share-week";
import { hasWeekToShare } from "@/lib/share-week";

export const metadata = { title: "Progress" };

export default async function Progress({ searchParams }: { searchParams: Promise<{ tab?: string; share?: string }> }) {
  const { user, profile } = await requireClient();
  const today = todayIn(user.timezone);
  const sp = await searchParams;
  const tab = asTab(sp.tab);
  const canShare = await hasWeekToShare(profile.id, today);
  return (
    <div>
      <PageHeader eyebrow="Your results" title="Progress" />
      <ShareWeek hasData={canShare} autoOpen={sp.share === "week"} />
      <ProgressDashboard
        clientId={profile.id}
        today={today}
        goal={profile.goal}
        tab={tab}
        hrefFor={(t) => `/app/progress?tab=${t}`}
        measurementForm={<MeasurementForm today={today} />}
        photoForm={<PhotoUploadForm today={today} />}
        photoDelete={deletePhotoAction}
      />
    </div>
  );
}
