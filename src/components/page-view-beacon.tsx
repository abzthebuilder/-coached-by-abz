"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

let firstOfVisit = true;

/** Counts a view of each public page. No cookies and no storage on the visitor's device. */
export function PageViewBeacon() {
  const path = usePathname();
  useEffect(() => {
    const body: { p: string; r?: string } = { p: path };
    // Where they came from (e.g. Instagram), sent once per visit, with the page they landed on.
    if (firstOfVisit) body.r = document.referrer;
    firstOfVisit = false;
    const data = JSON.stringify(body);
    if (!navigator.sendBeacon?.("/api/stats", new Blob([data], { type: "text/plain" })))
      fetch("/api/stats", { method: "POST", body: data, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
