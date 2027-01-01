"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "./ui";

/** A website menu link that shows (and tells screen readers) which page you're on. */
export function SiteNavLink({
  href,
  className,
  activeClassName,
  onClick,
  children,
}: {
  href: string;
  className?: string;
  activeClassName?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";
  const active = path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined} className={cx(className, active && activeClassName)}>
      {children}
    </Link>
  );
}

/** Leaves something out on one page, e.g. the header's Apply button on the application itself. */
export function HideOnPage({ path, children }: { path: string; children: ReactNode }) {
  return usePathname() === path ? null : <>{children}</>;
}
