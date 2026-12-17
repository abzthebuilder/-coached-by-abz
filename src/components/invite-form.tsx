"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { FormState } from "./form";
import { FormMessage, PendingProvider, SubmitButton, useKeepAction } from "./form";
import { Field, cx } from "./ui";

type Purpose = "invite" | "reset";

/**
 * Puts text on the clipboard. Uses the Clipboard API where the browser has it, and otherwise selects the link
 * box and copies that (older phones, in-app browsers). Returns false if the phone refused, so we can say so
 * instead of leaving an old link on the clipboard to be pasted by mistake.
 */
async function copyText(text: string, field: HTMLTextAreaElement | null): Promise<boolean> {
  if (!navigator.clipboard?.writeText) {
    // Must run straight away in the tap, before any await, or the phone blocks it.
    if (!field) return false;
    field.focus();
    field.setSelectionRange(0, field.value.length);
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The one-time link, with Share (the phone's share sheet: WhatsApp, Messages…), Copy and Text it. */
export function CopyLink({ link, name, purpose = "invite" }: { link: string; name?: string; purpose?: Purpose }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [canShare, setCanShare] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  useEffect(() => setStatus("idle"), [link]);

  const hi = `Hi${name ? ` ${name.trim().split(/\s+/)[0]}` : ""}`;
  // The link goes inside the text (not as a separate "url"), because some apps drop one or the other.
  const message =
    purpose === "reset"
      ? `${hi}, here's your link to choose a new password for your Coached by ABZ account (it works once): ${link}`
      : `${hi}, here's your private link to set up your Coached by ABZ account: ${link}`;

  const copy = async () => setStatus((await copyText(link, field.current)) ? "copied" : "failed");
  const share = async () => {
    try {
      await navigator.share({ text: message });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setStatus("failed"); // AbortError = they closed the share sheet
    }
  };

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-gold/40 bg-gold/5 p-3">
      <label className="block text-xs text-mute" htmlFor={id}>
        {purpose === "reset" ? "Password reset link" : "Private invite link"}. It works once.
      </label>
      <textarea
        id={id}
        ref={field}
        readOnly
        rows={2}
        value={link}
        onFocus={(e) => e.target.setSelectionRange(0, e.target.value.length)}
        className="field resize-none !py-2 text-sm leading-snug [overflow-wrap:anywhere]"
      />
      <div className="grid grid-cols-2 gap-2">
        {canShare ? (
          <button type="button" onClick={share} className="press min-h-11 rounded-xl bg-gold font-semibold text-ink">
            Share link
          </button>
        ) : (
          <a
            className="press flex min-h-11 items-center justify-center rounded-xl bg-gold font-semibold text-ink"
            href={`sms:?&body=${encodeURIComponent(message)}`}
          >
            Text it
          </a>
        )}
        <button
          type="button"
          onClick={copy}
          className={cx("press min-h-11 rounded-xl border font-semibold", status === "copied" ? "border-gold text-gold" : "border-line")}
        >
          {status === "copied" ? "Copied ✓" : "Copy link"}
        </button>
      </div>
      <p role="status" className={cx("text-xs", status === "failed" ? "text-warn" : "text-mute")}>
        {status === "failed"
          ? "Your phone didn't let me copy it. Press and hold the link above, tap Select All, then Copy."
          : status === "copied"
            ? `Copied. Paste it into WhatsApp or Messages. The preview should say “${purpose === "reset" ? "Choose a new password" : "You're invited"}”.`
            : canShare
              ? "Tap Share link to send it in WhatsApp or Messages."
              : "Tap Text it, or copy the link and paste it into a message."}
      </p>
    </div>
  );
}

export function LinkActionForm({
  action,
  children,
  submitLabel,
  name,
  purpose,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  children?: React.ReactNode;
  submitLabel: string;
  name?: string;
  purpose?: Purpose;
}) {
  const { state, onSubmit, pending } = useKeepAction(action);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <PendingProvider pending={pending}>
        {children}
        <SubmitButton className="w-full">{submitLabel}</SubmitButton>
        <FormMessage state={state} />
        {state?.link && <CopyLink link={state.link} name={name} purpose={purpose} />}
      </PendingProvider>
    </form>
  );
}

export function InviteForm({ action }: { action: (s: FormState, fd: FormData) => Promise<FormState> }) {
  const [name, setName] = useState("");
  return (
    <LinkActionForm action={action} submitLabel="Create invite link" name={name}>
      <Field label="Client name">
        <input className="field" name="name" required autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Client email">
        <input className="field" name="email" type="email" required autoComplete="off" />
      </Field>
    </LinkActionForm>
  );
}
