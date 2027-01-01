"use client";
import { useEffect } from "react";

/** Installs the service worker on the portal and login pages (a moment after the page has loaded), so
 *  the "You're offline" page is ready on the phone before it's ever needed. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const t = setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
