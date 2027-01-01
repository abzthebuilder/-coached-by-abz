"use client";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { createStepsLinkAction, removeStepsLinkAction } from "@/app/actions/client";
import { copyText } from "@/lib/clipboard";
import { Check } from "./icons";
import { cx } from "@/lib/cx";
import { useFitHeight } from "@/lib/use-fit-height";

const btn = "press inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold disabled:opacity-50";

/** Account: send steps from Apple Health automatically, with an iPhone Shortcut and a private link. */
export function StepsShortcut({ connected, stepsToday, shortcutUrl }: { connected: boolean; stepsToday: number | null; shortcutUrl: string | null }) {
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const [error, setError] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useFitHeight(field, url ?? "");

  async function create() {
    if (connected && !window.confirm("Get a new link? The old one stops working, so you'll need to paste the new one into your shortcut.")) return;
    setBusy(true);
    setError("");
    const r = await createStepsLinkAction().catch(() => ({ ok: false as const, error: "That didn't work. Try again." }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setUrl(r.url);
    setCopy("idle");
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
          <label htmlFor={`${id}-link`} className="mb-1 block text-sm font-semibold">
            Your private link
          </label>
          <textarea
            id={`${id}-link`}
            ref={field}
            readOnly
            rows={1}
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            aria-describedby={`${id}-keep ${id}-copy`}
            className="block w-full resize-none overflow-hidden break-all rounded-lg border-0 bg-ink px-3 py-2 font-mono text-sm text-bone"
          />
          <p id={`${id}-keep`} className="mt-1 text-xs text-faint">
            Keep it to yourself: anyone with it can add steps to your log.
          </p>
          {shortcutUrl && (
            <a
              href={shortcutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cx(btn, "mt-3 w-full bg-gold text-ink")}
              onClick={() => void copyText(url, field.current).then((ok) => setCopy(ok ? "copied" : "failed"))}
            >
              Add the Shortcut
            </a>
          )}
          <button
            type="button"
            className={cx(btn, "mt-2", copy === "copied" ? "border border-gold text-gold" : shortcutUrl ? "border border-line" : "bg-gold text-ink")}
            onClick={async () => setCopy((await copyText(url, field.current)) ? "copied" : "failed")}
          >
            {copy === "copied" ? (
              <>
                <Check size={16} className="mr-1.5" />
                Copied
              </>
            ) : (
              "Copy link"
            )}
          </button>
          <p id={`${id}-copy`} role="status" className={cx("mt-1 text-xs", copy === "failed" ? "text-warn" : "text-mute")}>
            {copy === "failed"
              ? "Your phone didn't let me copy it. Press and hold the link above, tap Select All, then Copy."
              : copy === "copied"
                ? shortcutUrl
                  ? "Copied. Paste it when your iPhone asks for your link."
                  : "Copied. You'll paste it in step 3."
                : ""}
          </p>
        </div>
        {shortcutUrl ? (
          <>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-mute marker:font-semibold marker:text-gold">
              <li>
                Tap <strong className="text-bone">Add the Shortcut</strong> above. Your link is copied for you.
              </li>
              <li>
                In Shortcuts, tap <strong className="text-bone">Add Shortcut</strong>. When it asks for your link, paste it.
              </li>
              <li>
                Tap the new shortcut once and allow it to read your steps. It should say <em>Saved … steps for today</em>.
              </li>
              <li>
                To make it automatic: <strong className="text-bone">Automation</strong> tab → <strong className="text-bone">+</strong> →{" "}
                <strong className="text-bone">Time of Day</strong>, 9:30pm, Daily → <strong className="text-bone">Run Immediately</strong> → choose{" "}
                <strong className="text-bone">Send steps to ABZ</strong>.
              </li>
            </ol>
            <details className="rounded-xl bg-char-2 p-3">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Or build it yourself</summary>
              <div className="mt-2">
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
              </div>
            </details>
          </>
        ) : (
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
        )}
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
          <span className="mr-2 rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-ink">On</span>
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
          <button type="button" disabled={busy} onClick={stop} className={`${btn} ml-auto border border-warn/60 text-warn`}>
            Stop
          </button>
        )}
      </div>
    </div>
  );
}
