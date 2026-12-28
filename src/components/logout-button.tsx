"use client";
import { logoutAction } from "@/app/actions/auth";
import { clearAllCheckInDrafts } from "@/lib/checkin-draft";

/** Log out, and remove any unfinished check-in answers saved on this phone. */
export function LogoutButton({ className }: { className?: string }) {
  return (
    <form action={logoutAction} onSubmit={clearAllCheckInDrafts}>
      <button className={className}>Log out</button>
    </form>
  );
}
