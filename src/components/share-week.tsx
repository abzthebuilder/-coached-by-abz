"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { Close } from "./icons";

/**
 * "Share my week": shows the story image, then hands it to the phone's share sheet (Instagram,
 * WhatsApp, Photos…). The image is fetched before the Share button is enabled, so tapping it
 * opens the share sheet straight away (iPhones refuse if there's a wait first).
 */
export function ShareWeek({ hasData, autoOpen = false }: { hasData: boolean; autoOpen?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [canShare, setCanShare] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await fetch(`/app/share/week?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const f = new File([blob], "my-week.png", { type: "image/png" });
      setFile(f);
      setUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
      setCanShare(typeof navigator.canShare === "function" && navigator.canShare({ files: [f] }));
    } catch {
      setError("Couldn't make the image. Check your connection and try again.");
    }
  }, []);

  const open = useCallback(() => {
    dialog.current?.showModal();
    void load();
  }, [load]);

  useEffect(() => {
    if (!autoOpen || !hasData) return;
    open();
    // Don't open again on refresh.
    const u = new URL(window.location.href);
    u.searchParams.delete("share");
    window.history.replaceState(null, "", u.pathname + u.search);
  }, [autoOpen, hasData, open]);

  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: "My week" });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("Sharing didn't work here. Use Save image instead.");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={!hasData}
        className="press mb-4 flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border border-gold/50 bg-gradient-to-r from-gold/15 to-transparent p-4 text-left disabled:opacity-60"
      >
        <span>
          <span className="block font-semibold text-gold">Share my week</span>
          <span className="block text-sm text-mute">
            {hasData ? "Post your week to your Instagram Story" : "Log a workout or your steps this week, then share it here"}
          </span>
        </span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-gold)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
          <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        aria-label="Share my week"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="sheet m-0 mt-auto w-full max-w-none rounded-t-3xl border border-line bg-char p-0 text-bone backdrop:bg-black/70 sm:m-auto sm:max-w-md sm:rounded-3xl"
      >
        <div className="safe-bottom p-5">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line sm:hidden" />
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl uppercase">Share my week</h2>
            <button type="button" onClick={() => dialog.current?.close()} className="flex min-h-11 min-w-11 items-center justify-center text-mute" aria-label="Close">
              <Close />
            </button>
          </div>
          <div className="mx-auto aspect-[9/16] w-full max-w-[min(15rem,34dvh)] overflow-hidden rounded-xl border border-line bg-ink">
            {url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt="Your week: workouts, weight lifted, steps and new bests" className="h-full w-full object-cover" />
            ) : (
              <div className="skeleton h-full w-full rounded-none" aria-hidden />
            )}
          </div>
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
              {error}
            </p>
          )}
          <div className={cx("mt-4 grid gap-2", canShare ? "grid-cols-2" : "grid-cols-1")}>
            {canShare && (
              <button type="button" onClick={share} disabled={!file} className="press min-h-12 rounded-xl bg-gold font-semibold text-ink disabled:opacity-50">
                Share
              </button>
            )}
            <a
              href={url ?? undefined}
              download="my-week.png"
              aria-disabled={!url}
              className={cx(
                "press flex min-h-12 items-center justify-center rounded-xl border border-line font-semibold",
                !url && "pointer-events-none opacity-50",
              )}
            >
              Save image
            </a>
          </div>
          <p className="mt-3 text-center text-xs text-faint">
            {canShare
              ? "For Instagram, tap Share, then Instagram, then Stories."
              : "Save the image, then add it to your Instagram Story from your photos."}{" "}
            Only you see this until you post it.
          </p>
        </div>
      </dialog>
    </>
  );
}
