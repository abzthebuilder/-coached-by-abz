import { requireClient } from "@/lib/auth";
import { loadThread, markThreadRead } from "@/lib/messages";
import { MessageThread } from "@/components/message-thread";
import { CoachAvatar } from "@/components/coach-avatar";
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
      <MessageThread
        initial={initial}
        otherName="ABZ"
        emptyText="No messages yet. Ask ABZ anything, any time."
        empty={
          <div className="flex flex-col items-center rounded-3xl border border-gold/30 bg-char bg-[radial-gradient(100%_80%_at_50%_0%,color-mix(in_oklab,var(--color-gold)_14%,transparent),transparent_70%)] px-6 py-8 text-center">
            <CoachAvatar size={80} className="ring-2" />
            <h2 className="mt-4 font-display text-2xl uppercase leading-tight">Message me any time</h2>
            <p className="mt-2 max-w-xs text-sm text-mute">
              Questions about training, food or anything else. Type below or send a voice note, and I&apos;ll get back to you here.
            </p>
            <p className="mt-3 text-sm font-semibold text-gold">ABZ</p>
          </div>
        }
      />
    </div>
  );
}
