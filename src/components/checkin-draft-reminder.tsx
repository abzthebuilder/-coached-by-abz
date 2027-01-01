"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { hasCheckInDraft } from "@/lib/checkin-draft";
import { ArrowRight } from "./icons";

/** On Today: a nudge back to a check-in they started on this phone but didn't send. */
export function CheckInDraftReminder({ profileId }: { profileId: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(hasCheckInDraft(profileId)), [profileId]);
  if (!show) return null;
  return (
    <Link
      href="/app/check-ins/new"
      className="press flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-gold/50 bg-gold/10 p-4"
    >
      <span>
        <span className="block font-semibold text-gold">Finish your check-in</span>
        <span className="block text-sm text-mute">Your answers so far are saved on this phone. It isn&apos;t sent yet.</span>
      </span>
      <ArrowRight size={20} className="shrink-0 text-gold" />
    </Link>
  );
}
