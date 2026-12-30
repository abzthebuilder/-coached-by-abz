"use client";
import { useEffect, useState } from "react";
import { Close, Share } from "./icons";

const KEY = "abz-home-tip-dismissed";

/** On iPhone/iPad Safari, a slim line suggesting adding the portal to the home screen. Shown until dismissed. */
export function HomeScreenTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      setShow(ios && !standalone && localStorage.getItem(KEY) !== "1");
    } catch {
      setShow(false);
    }
  }, []);
  if (!show) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line/70 bg-char py-1 pl-3 pr-1 text-sm">
      <Share size={18} className="shrink-0 text-gold" />
      <p className="flex-1 py-2 text-mute">
        <strong className="text-bone">Use it like an app.</strong> In Safari, tap Share, then Add to Home Screen.
      </p>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(KEY, "1");
          } catch {}
          setShow(false);
        }}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-mute hover:text-bone"
        aria-label="Hide this tip"
      >
        <Close size={18} />
      </button>
    </div>
  );
}
