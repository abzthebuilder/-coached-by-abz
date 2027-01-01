"use client";
import { useRef, useState, type ReactNode } from "react";
import { ActionForm, SubmitButton, type FormState } from "./form";
import { Sheet } from "./sheet";
import { Field } from "./ui";
import { createSavedReplyAction } from "@/app/actions/coach";
import { VoiceRecorder } from "./voice-note";

export type SavedReplyOption = { id: string; title: string; body: string };

/**
 * The coach's check-in reply box, with saved replies: tap one to drop it in (then edit it),
 * or save what you've written for next time. "{name}" becomes the client's first name.
 */
export function ReplyComposer({
  action,
  hidden,
  saved,
  firstName,
  extra,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  hidden: Record<string, string>;
  saved: SavedReplyOption[];
  firstName: string;
  /** Extra controls inside the form (e.g. the voice note recorder). */
  extra?: ReactNode;
}) {
  const [body, setBody] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const insert = (text: string) => {
    const filled = text.replaceAll("{name}", firstName);
    setBody((cur) => (cur.trim() ? `${cur.trimEnd()}\n\n${filled}` : filled));
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  return (
    <div className="mt-3 space-y-2">
      {/* The sheets hold their own forms, so they sit outside the reply form. */}
      <div className="flex flex-wrap gap-2">
        <Sheet
          title="Saved replies"
          triggerClassName="press min-h-11 rounded-lg border border-line px-3 text-sm font-semibold text-gold"
          trigger={<>Saved replies{saved.length ? ` (${saved.length})` : ""}</>}
        >
          {(close) =>
            saved.length === 0 ? (
              <p className="text-sm text-mute">
                Nothing saved yet. Write a reply you&apos;ll use again, then tap <strong className="text-bone">Save for next time</strong>.
              </p>
            ) : (
              <ul className="max-h-[60dvh] space-y-2 overflow-y-auto">
                {saved.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        insert(r.body);
                        close();
                      }}
                      className="press block min-h-14 w-full rounded-xl border border-line bg-char-2 px-3 py-2.5 text-left"
                    >
                      <span className="block font-semibold">{r.title}</span>
                      <span className="line-clamp-2 block text-sm text-mute">{r.body}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          }
        </Sheet>
        <Sheet
          title="Save for next time"
          triggerClassName="press min-h-11 rounded-lg px-3 text-sm text-mute"
          trigger={<>Save for next time</>}
        >
          {(close) => (
            <ActionForm action={createSavedReplyAction} onSuccess={() => setTimeout(close, 900)} className="space-y-3">
              <Field label="Name" hint="Only you see this, e.g. “Great week” or “Missed sessions”.">
                <input className="field" name="title" maxLength={60} required />
              </Field>
              <Field label="What it says" hint="Write {name} where their first name should go.">
                <textarea className="field min-h-36" name="body" defaultValue={firstName ? body.replaceAll(firstName, "{name}") : body} required />
              </Field>
              <SubmitButton className="w-full">Save reply</SubmitButton>
            </ActionForm>
          )}
        </Sheet>
      </div>
      <ActionForm action={action} onSuccess={() => setBody("")} resetOnSuccess className="space-y-2">
        {Object.entries(hidden).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <textarea
          ref={box}
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="field min-h-28"
          placeholder="Your reply: what went well, what to change this week…"
          aria-label="Reply"
        />
        <VoiceRecorder />
        {extra}
        <SubmitButton className="w-full" pendingText="Sending…">
          Send reply
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
