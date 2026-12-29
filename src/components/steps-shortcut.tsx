"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createStepsLinkAction, removeStepsLinkAction } from "@/app/actions/client";

const btn = "press inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold disabled:opacity-50";

/** Account: send steps from Apple Health automatically, with an iPhone Shortcut and a private link. */
export function StepsShortcut({ connected, stepsToday }: { connected: boolean; stepsToday: number | null }) {
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    if (connected && !window.confirm("Get a new link? The old one stops working, so you'll need to paste the new one into your shortcut.")) return;
    setBusy(true);
    setError("");
    const r = await createStepsLinkAction().catch(() => ({ ok: false as const, error: "That didn't work. Try again." }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setUrl(r.url);
    setCopied(false);
  }
  async function stop() {
    if (!window.confirm("Stop your iPhone sending steps? The link stops working. Steps already saved stay.")) return;
    setBusy(true);
    await removeStepsLinkAction();
    setBusy(false);
    setUrl(null);
    router.refresh();
  }

  if (url)
    return (
      <div className="space-y-4">
        <div>
          <div className="mb-1 text-sm font-semibold">Your private link</div>
          <p className="select-all break-all rounded-lg bg-ink px-3 py-2 font-mono text-sm text-bone">{url}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={`${btn} bg-gold text-ink`}
              onClick={async () => {
                await navigator.clipboard?.writeText(url).catch(() => {});
                setCopied(true);
              }}
            >
              {copied ? "Copied ✓" : "Copy link"}
            </button>
            <span className="text-xs text-faint">Keep it to yourself: anyone with it can add steps to your log.</span>
          </div>
        </div>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-mute marker:font-semibold marker:text-gold">
          <li>
            Open the <strong className="text-bone">Shortcuts</strong> app and tap <strong className="text-bone">+</strong>.
          </li>
          <li>
            Add <strong className="text-bone">Find Health Samples</strong>. Set the type to <strong className="text-bone">Steps</strong>, add the filter{" "}
            <strong className="text-bone">Start Date is Today</strong>, and set <strong className="text-bone">Group By</strong> to{" "}
            <strong className="text-bone">Day</strong>.
          </li>
          <li>
            Add <strong className="text-bone">Get Contents of URL</strong> and paste your link. Tap the arrow to show more: set Method to{" "}
            <strong className="text-bone">POST</strong> and Request Body to <strong className="text-bone">Form</strong>. Add a Text field called{" "}
            <strong className="text-bone">steps</strong> and set its value to <strong className="text-bone">Health Samples</strong>.
          </li>
          <li>
            Name it &ldquo;Send steps to ABZ&rdquo; and tap ▶ to test. It should say <em>Saved … steps for today</em>.
          </li>
          <li>
            To make it automatic: <strong className="text-bone">Automation</strong> tab → <strong className="text-bone">+</strong> →{" "}
            <strong className="text-bone">Time of Day</strong>, 9:30pm, Daily → <strong className="text-bone">Run Immediately</strong> → choose your
            shortcut.
          </li>
        </ol>
        <p className="text-xs text-faint">
          Menus can look a little different on older iPhones. It&apos;s fine to run it more than once a day: the app keeps the highest number for the day.
        </p>
        <button type="button" className={`${btn} border border-line`} onClick={() => (setUrl(null), router.refresh())}>
          Done
        </button>
      </div>
    );

  return (
    <div className="space-y-3">
      {connected ? (
        <p className="text-sm">
          <span className="mr-2 rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold uppercase text-ink">On</span>
          <span className="text-mute">
            Your iPhone can send your steps. Today so far: <span className="text-bone tabular-nums">{stepsToday == null ? "none yet" : stepsToday.toLocaleString("en-GB")}</span>
          </span>
        </p>
      ) : (
        <p className="text-sm text-mute">
          Using an iPhone? A free Shortcut can send your steps from Apple Health every evening, so you don&apos;t have to type them. It takes about two
          minutes to set up. (On Android, keep logging steps on Today.)
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-warn">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={create} className={`${btn} ${connected ? "border border-line" : "bg-gold text-ink"}`}>
          {busy ? "One moment…" : connected ? "Get a new link" : "Set it up"}
        </button>
        {connected && (
          <button type="button" disabled={busy} onClick={stop} className={`${btn} text-mute hover:text-bone`}>
            Stop
          </button>
        )}
      </div>
    </div>
  );
}
