import { requireClient } from "@/lib/auth";
import { loadThread, markThreadRead } from "@/lib/messages";
import { MessageThread } from "@/components/message-thread";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Messages" };

export default async function Messages() {
  const { user, profile } = await requireClient();
  const initial = await loadThread(profile.id, user.id);
  await markThreadRead(profile.id, user.id);
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Private, just you and ABZ" title="Messages">
        Questions between check-ins? Message ABZ here, or send a voice note.
      </PageHeader>
      <MessageThread initial={initial} otherName="ABZ" emptyText="No messages yet. Ask ABZ anything, any time." />
    </div>
  );
}
