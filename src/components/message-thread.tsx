"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { deleteDirectMessageAction, sendDirectMessageAction } from "@/app/actions/messages";
import { AudioPlayer, VoiceRecorder } from "./voice-note";
import { cx } from "@/lib/cx";
import { CoachAvatar } from "./coach-avatar";

type Dm = { id: string; body: string; at: string; mine: boolean; fromCoach: boolean; audio: { url: string; seconds: number | null } | null; seen: boolean };
type Thread = { messages: Dm[]; hasEarlier: boolean };

const POLL_MS = 4000;
const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const scrollToEnd = (smooth = false) => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth ? "smooth" : "auto" });

/**
 * The private conversation between a client and their coach: text and voice notes, newest at the bottom.
 * `clientId` is only passed on the coach's side (the client's thread is always their own).
 */
export function MessageThread({
  initial,
  clientId,
  otherName,
  emptyText,
  empty,
}: {
  initial: Thread;
  clientId?: string;
  otherName: string;
  emptyText: string;
  /** Shown instead of emptyText when there are no messages yet. */
  empty?: ReactNode;
}) {
  const [messages, setMessages] = useState(initial.messages);
  const [hasEarlier, setHasEarlier] = useState(initial.hasEarlier);
  const [draft, setDraft] = useState("");
  const [hasVoice, setHasVoice] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const lastCount = useRef(initial.messages.length);
  const qs = clientId ? `client=${encodeURIComponent(clientId)}` : "";

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/messages?${qs}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as Thread;
      // Keep any earlier pages already loaded.
      setMessages((cur) => {
        const firstNew = data.messages[0]?.at;
        const older = firstNew ? cur.filter((m) => m.at < firstNew) : [];
        return [...older, ...data.messages];
      });
    } catch {
      /* offline: try again next time */
    }
  }, [qs]);

  useEffect(() => {
    setMounted(true);
    scrollToEnd();
    const t = window.setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (messages.length > lastCount.current) {
      const nearBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 400;
      if (nearBottom) scrollToEnd(true);
    }
    lastCount.current = messages.length;
  }, [messages.length]);

  async function loadEarlier() {
    const oldest = messages[0]?.at;
    if (!oldest) return;
    const res = await fetch(`/api/messages?${qs}&before=${encodeURIComponent(oldest)}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as Thread;
    setMessages((m) => [...data.messages, ...m]);
    setHasEarlier(data.hasEarlier);
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!form.current || sending || (!draft.trim() && !hasVoice)) return;
    setSending(true);
    setError("");
    const fd = new FormData(form.current);
    const sent = draft;
    const res = await sendDirectMessageAction(fd);
    setSending(false);
    if (!res.ok) return setError(res.error);
    setDraft((d) => (d === sent ? "" : d));
    form.current?.reset();
    await refresh();
    scrollToEnd(true);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Desktop: Enter sends, Shift+Enter is a new line. Phones keep Enter as a new line.
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      send();
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this message? It goes for both of you.")) return;
    const res = await deleteDirectMessageAction(id);
    if (!res.ok) setError(res.error);
    setOpen(null);
    setMessages((m) => m.filter((x) => x.id !== id));
  }

  const lastMine = [...messages].reverse().find((m) => m.mine);

  return (
    <div>
      {hasEarlier && (
        <button onClick={loadEarlier} className="mb-3 min-h-11 w-full rounded-xl border border-line text-sm text-mute">
          Load earlier messages
        </button>
      )}
      {messages.length === 0 && (empty ?? <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-mute">{emptyText}</p>)}

      <ol className="space-y-2" aria-label={`Messages with ${otherName}`} aria-live="polite">
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = mounted && (!prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString());
          const grouped = prev && prev.mine === m.mine && !newDay && Date.parse(m.at) - Date.parse(prev.at) < 5 * 60000;
          const who = m.mine ? "You" : otherName;
          return (
            <li key={m.id}>
              {newDay && <div className="my-4 text-center text-xs font-semibold uppercase tracking-wide text-faint">{dayLabel(m.at)}</div>}
              <div className={cx("flex flex-col", m.mine ? "items-end" : "items-start")}>
                {!grouped && (
                  <div className={cx("mb-1 flex items-center gap-2 px-1 text-xs", m.mine && "flex-row-reverse")}>
                    {m.fromCoach && !m.mine && <CoachAvatar size={22} />}
                    <span className={cx("font-semibold", m.fromCoach && !m.mine ? "text-gold" : "text-mute")}>{who}</span>
                    <span className="text-faint">{mounted ? timeLabel(m.at) : ""}</span>
                  </div>
                )}
                <div
                  className={cx(
                    "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl text-[15px] leading-snug",
                    m.audio ? "w-72 max-w-[85%] p-2" : "px-3.5 py-2.5",
                    m.mine ? "rounded-br-md bg-gold text-ink" : m.fromCoach ? "rounded-bl-md border border-gold/40 bg-gold/10" : "rounded-bl-md bg-char-2",
                  )}
                >
                  {m.audio && (
                    <div className={cx("rounded-xl p-1.5", m.mine ? "bg-ink/90 text-bone" : "bg-char")}>
                      <AudioPlayer src={m.audio.url} seconds={m.audio.seconds} label={`voice note from ${who === "You" ? "you" : who}`} />
                    </div>
                  )}
                  {m.body && <span className={cx("block", m.audio && "px-1.5 pb-0.5 pt-2")}>{m.body}</span>}
                </div>
                {m.mine && (
                  <div className="mt-0.5 flex items-center gap-1 pl-1 text-xs text-faint">
                    {m.id === lastMine?.id && <span>{m.seen ? "Seen" : "Sent"}</span>}
                    <button
                      type="button"
                      onClick={() => (open === m.id ? remove(m.id) : setOpen(m.id))}
                      onBlur={() => setTimeout(() => setOpen((o) => (o === m.id ? null : o)), 200)}
                      className={cx("-my-1.5 min-h-11 rounded px-2", open === m.id ? "font-semibold text-warn" : "text-faint hover:text-mute")}
                      aria-label={open === m.id ? "Tap again to delete this message" : "Delete this message"}
                    >
                      {open === m.id ? "Tap again to delete" : "Delete"}
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <form ref={form} onSubmit={send} className="sticky bottom-20 z-10 mt-4 md:bottom-4">
        {clientId && <input type="hidden" name="clientId" value={clientId} />}
        {error && (
          <p role="alert" className="mb-2 rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
            {error}
          </p>
        )}
        <div className="space-y-2 rounded-2xl border border-line bg-char p-2 shadow-lg shadow-black/60">
          <div className="flex items-end gap-2">
            <textarea
              name="body"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKey}
              readOnly={sending}
              rows={1}
              maxLength={4000}
              placeholder={`Message ${otherName}`}
              aria-label={`Message ${otherName}`}
              className="field max-h-40 min-h-11 flex-1 resize-none [field-sizing:content]"
            />
            <button
              type="submit"
              disabled={sending || (!draft.trim() && !hasVoice)}
              className="press min-h-11 shrink-0 rounded-xl bg-gold px-4 text-sm font-semibold text-ink disabled:opacity-40"
            >
              {sending ? "Sending…" : "Send"}
            </button>
          </div>
          <VoiceRecorder onChange={setHasVoice} />
        </div>
      </form>
    </div>
  );
}
