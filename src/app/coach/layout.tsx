import type { Metadata } from "next";
import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { db } from "@/lib/db";
import { communityFor, unreadCount } from "@/lib/community";
import { CommunityLink } from "@/components/community-link";
import { Logo, SkipLink } from "@/components/ui";
import { ServiceWorker } from "@/components/service-worker";
import { CoachNav } from "@/components/coach-nav";
import { SlideDirection } from "@/components/motion/slide-direction";
import { PortalMenu, type MenuGroup } from "@/components/portal-menu";
import { cookies } from "next/headers";
import { NavTip } from "@/components/nav-tip";
import { tipCookie } from "@/lib/tips";
import { unreadForCoach } from "@/lib/messages";

// Private pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const coach = await requireCoach();
  await communityFor(coach); // makes sure the coach is in their own community
  const showTip = !(await cookies()).has(tipCookie("coach-nav"));
  const [newLeads, unread, dms] = await Promise.all([
    db.lead.count({ where: { coachId: coach.id, status: "NEW" } }),
    unreadCount(coach.id),
    unreadForCoach(coach.id),
  ]);
  const unreadDms = [...dms.values()].reduce((a, b) => a + b, 0);
  const menu: MenuGroup[] = [
    {
      title: "Coaching",
      items: [
        { href: "/coach", label: "Clients", icon: "clients", also: "/coach/clients", desc: "Tap a client for plans, macros and tasks" },
        { href: "/coach#invite", label: "Invite a client", icon: "invite", desc: "Send someone their sign-up link" },
        { href: "/coach/leads", label: "Leads", icon: "leads", desc: "Applications from your website", badge: newLeads },
        { href: "/coach/messages", label: "Messages", icon: "message", desc: "Private messages and voice notes with clients", badge: unreadDms },
        { href: "/coach/check-ins", label: "Check-ins", icon: "checkins", desc: "Who needs a reply and who's due" },
        { href: "/coach/templates", label: "Templates", icon: "training", desc: "Workouts you reuse in clients' plans" },
      ],
    },
    {
      title: "More",
      items: [
        { href: "/coach/community", label: "Group chat", icon: "chat", desc: "Your client community: post, pin, moderate", badge: unread },
        {
          href: "/coach/settings",
          label: "Settings",
          icon: "settings",
          desc: "Jump straight to a section:",
          jump: [
            { href: "/coach/settings#application-form", label: "Application form" },
            { href: "/coach/settings#notifications", label: "Notifications" },
            { href: "/coach/settings#emails", label: "Emails" },
            { href: "/coach/settings#saved-replies", label: "Saved replies" },
            { href: "/coach/settings#two-step", label: "Two-step login" },
            { href: "/coach/settings#password", label: "Password" },
          ],
        },
        { href: "/coach/stats", label: "Website visitors", icon: "progress", desc: "Visits, top pages and where people come from" },
        { href: "/", label: "Your website", icon: "website", desc: "See it the way visitors do" },
      ],
    },
  ];
  return (
    <div className="portal-shell min-h-dvh">
      <SkipLink />
      <ServiceWorker />
      <SlideDirection area="coach" />
      <header className="sticky top-0 z-30 border-b border-line/60 bg-ink/90 backdrop-blur [view-transition-name:portal-header]">
        <div className="@container mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4">
          <Link href="/coach" className="flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap">
            <Logo className="text-lg" />
            <span className="hidden rounded-md bg-gold px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-ink min-[400px]:inline">Coach</span>
          </Link>
          <CoachNav variant="top" newLeads={newLeads} />
          <div className="-mr-2.5 flex items-center">
            <CommunityLink href="/coach/community" unread={unread} />
            <PortalMenu name={coach.name} role="Coach" groups={menu} />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 pb-28 pt-5 lg:pb-12">
        {showTip && (
          <NavTip id="coach-nav">
            <strong className="text-gold">Where everything is:</strong> your main pages are in the tabs{" "}
            <span className="lg:hidden">at the bottom</span>
            <span className="hidden lg:inline">at the top</span>. <strong>Chat</strong> is the client group chat. <strong>Menu</strong> has everything
            else, like Invite, Settings and Log out.
          </NavTip>
        )}
        {children}
      </main>
      <CoachNav variant="bottom" newLeads={newLeads} />
    </div>
  );
}
