import type { Metadata } from "next";
import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { BottomNav, SideNav } from "@/components/portal-nav";
import { PortalMenu, type MenuGroup } from "@/components/portal-menu";
import { cookies } from "next/headers";
import { NavTip } from "@/components/nav-tip";
import { tipCookie } from "@/lib/tips";
import { Logo, SkipLink } from "@/components/ui";
import { ServiceWorker } from "@/components/service-worker";
import { db } from "@/lib/db";
import { unreadCount } from "@/lib/community";
import { unreadForClient } from "@/lib/messages";
import { CommunityLink } from "@/components/community-link";
import { CelebrationHost } from "@/components/celebrate";
import { SlideDirection } from "@/components/motion/slide-direction";

// Private pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireClient();
  // Dot on Check-ins when the coach has replied since the client last posted.
  const latest = await db.checkIn.findFirst({
    where: { clientId: profile.id },
    orderBy: { createdAt: "desc" },
    include: { replies: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  const [unread, unreadDms] = await Promise.all([unreadCount(user.id), unreadForClient(profile.id, user.id)]);
  const showTip = !(await cookies()).has(tipCookie("client-nav"));
  const unreadReply = !!latest?.replies[0] && latest.replies[0].authorId !== user.id;
  const items = [
    { href: "/app", label: "Today", icon: "today" as const },
    { href: "/app/training", label: "Training", icon: "training" as const },
    { href: "/app/nutrition", label: "Nutrition", icon: "nutrition" as const },
    { href: "/app/progress", label: "Progress", icon: "progress" as const },
    { href: "/app/check-ins", label: "Check-ins", icon: "checkins" as const, badge: unreadReply },
  ];
  const menu: MenuGroup[] = [
    {
      title: "Your coaching",
      items: [
        { href: "/app", label: "Today", icon: "today", desc: "Workout, food targets, steps and tasks" },
        { href: "/app/training", label: "Training", icon: "training", desc: "Your programme and workout logs" },
        { href: "/app/nutrition", label: "Nutrition & steps", icon: "nutrition", desc: "Log food and steps, see your macros" },
        { href: "/app/progress", label: "Progress", icon: "progress", desc: "Weight, measurements, lifts, photos" },
        {
          href: "/app/check-ins",
          label: "Check-ins",
          icon: "checkins",
          desc: "Send check-ins, read ABZ's replies",
          badge: unreadReply ? "New reply" : undefined,
        },
        { href: "/app/messages", label: "Messages", icon: "message", desc: "Private messages and voice notes with ABZ", badge: unreadDms },
      ],
    },
    {
      title: "More",
      items: [
        { href: "/app/community", label: "Group chat", icon: "chat", desc: "Chat with ABZ and other clients", badge: unread },
        { href: "/app/account", label: "Account", icon: "account", desc: "Notifications, password, your data" },
      ],
    },
  ];
  return (
    <div className="portal-shell min-h-dvh">
      <SkipLink />
      <ServiceWorker />
      <CelebrationHost />
      <SlideDirection area="client" />
      <header className="sticky top-0 z-30 border-b border-line/60 bg-ink/90 backdrop-blur [view-transition-name:portal-header]">
        <div className="@container mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/app" className="flex min-h-11 shrink-0 items-center whitespace-nowrap">
            <Logo className="text-lg" />
          </Link>
          <div className="-mr-2.5 flex items-center">
            <CommunityLink href="/app/community" unread={unread} />
            <PortalMenu name={user.name} role="Signed in as" groups={menu} />
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl gap-8 px-4 md:pt-6">
        <aside className="hidden w-52 shrink-0 md:block">
          <div className="sticky top-20">
            <div className="mb-4 px-3 text-sm text-mute">{user.name}</div>
            <SideNav items={items} />
          </div>
        </aside>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-28 pt-5 md:pb-12 md:pt-0">
          {showTip && (
            <NavTip id="client-nav">
              <strong className="text-gold">Finding your way around:</strong> the tabs <span className="md:hidden">at the bottom</span>
              <span className="hidden md:inline">on the left</span> are your day-to-day. <strong>Chat</strong> is the group chat.
              <strong> Menu</strong> has everything else, including your Account.
            </NavTip>
          )}
          {children}
        </main>
      </div>
      <BottomNav items={items} />
    </div>
  );
}
