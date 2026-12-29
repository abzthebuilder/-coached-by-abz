"use client";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";

const MAX_SECONDS = 180;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A format this phone can record that the server accepts. iPhones record M4A; Android and Chrome, WebM. */
function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
}

/**
 * Record a voice note inside a form. Puts the recording in a hidden file input named "audio" (and its length
 * in "audioSeconds"), so the form's normal submit sends it. Clears itself when the form is reset after sending.
 */
export function VoiceRecorder({ onChange }: { onChange?: (hasNote: boolean) => void }) {
  const [state, setState] = useState<"idle" | "recording" | "ready" | "unsupported">("idle");
  const [secs, setSecs] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef(0);
  const started = useRef(0);

  useEffect(() => {
    if (typeof window !== "undefined" && (!navigator.mediaDevices?.getUserMedia || !pickMime())) setState("unsupported");
  }, []);

  const clear = () => {
    if (url) URL.revokeObjectURL(url);
    setUrl(null);
    setSecs(0);
    if (fileInput.current) fileInput.current.value = "";
    setState((s) => (s === "unsupported" ? s : "idle"));
    onChange?.(false);
  };
  const clearRef = useRef(clear);
  clearRef.current = clear;
  useEffect(() => {
    const form = fileInput.current?.form;
    if (!form) return;
    const onReset = () => clearRef.current();
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);
  useEffect(() => () => {
    window.clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function start() {
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Allow the microphone to record a voice note (your phone's Settings → Safari or the app → Microphone).");
      return;
    }
    const mimeType = pickMime();
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      window.clearInterval(timer.current);
      const seconds = Math.min(MAX_SECONDS, Math.max(1, Math.round((Date.now() - started.current) / 1000)));
      const type = (rec.mimeType || mimeType || "audio/mp4").split(";")[0];
      const blob = new Blob(chunks, { type });
      if (blob.size === 0) {
        setError("Nothing was recorded. Try again.");
        setState("idle");
        return;
      }
      const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
      const dt = new DataTransfer();
      dt.items.add(new File([blob], `voice-note.${ext}`, { type }));
      if (fileInput.current) fileInput.current.files = dt.files;
      setSecs(seconds);
      setUrl(URL.createObjectURL(blob));
      setState("ready");
      onChange?.(true);
    };
    recorder.current = rec;
    started.current = Date.now();
    rec.start(1000);
    setSecs(0);
    setState("recording");
    timer.current = window.setInterval(() => {
      const s = (Date.now() - started.current) / 1000;
      setSecs(s);
      if (s >= MAX_SECONDS) rec.stop();
    }, 250);
  }

  return (
    <div>
      <input ref={fileInput} type="file" name="audio" accept="audio/*" className="hidden" tabIndex={-1} aria-hidden />
      <input type="hidden" name="audioSeconds" value={state === "ready" ? String(Math.round(secs)) : ""} />
      {state === "unsupported" ? null : state === "idle" ? (
        <button type="button" onClick={start} className="press flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold text-gold">
          <MicIcon /> Record a voice note
        </button>
      ) : state === "recording" ? (
        <div className="flex items-center gap-3 rounded-xl border border-warn/50 bg-warn/10 px-3 py-1.5" role="status">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-warn motion-reduce:animate-none" aria-hidden />
          <span className="tabular flex-1 text-sm font-semibold">
            Recording {fmt(secs)} <span className="font-normal text-mute">/ 3:00</span>
          </span>
          <button type="button" onClick={() => recorder.current?.stop()} className="press min-h-10 rounded-lg bg-bone px-3 text-sm font-semibold text-ink">
            Stop
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-char-2 p-1.5 pr-2">
          {url && <AudioPlayer src={url} seconds={secs} label="Your voice note" />}
          <button type="button" onClick={clear} className="min-h-10 shrink-0 rounded-lg px-2 text-sm text-mute hover:text-warn">
            Delete
          </button>
        </div>
      )}
      {error && <p className="mt-1.5 text-sm text-warn">{error}</p>}
    </div>
  );
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

/** A compact voice-note player: gold play button, progress bar and time. */
export function AudioPlayer({ src, seconds, label, className }: { src: string; seconds: number | null; label: string; className?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const total = seconds ?? 0;
  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      document.querySelectorAll("audio").forEach((o) => o !== a && o.pause());
      a.play().catch(() => setFailed(true));
    } else a.pause();
  };
  const pct = total ? Math.min(100, (at / total) * 100) : 0;
  return (
    <div className={cx("flex min-w-0 flex-1 items-center gap-2.5", className)}>
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setAt(0);
        }}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={`${playing ? "Pause" : "Play"} ${label}${total ? `, ${fmt(total)}` : ""}`}
        className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-ink"
      >
        {playing ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden>
            <rect x="2" y="1" width="3.5" height="12" rx="1" />
            <rect x="8.5" y="1" width="3.5" height="12" rx="1" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden className="ml-0.5">
            <path d="M3 1.5v11a.8.8 0 0 0 1.2.7l9-5.5a.8.8 0 0 0 0-1.4l-9-5.5A.8.8 0 0 0 3 1.5Z" />
          </svg>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <div className="h-1.5 overflow-hidden rounded-full bg-char-3" aria-hidden>
          <div className="h-full rounded-full bg-gold transition-[width] duration-200 ease-linear" style={{ width: `${pct}%` }} />
        </div>
        <div className="tabular mt-1 text-xs text-mute">
          {failed ? "Couldn't play this voice note." : `${playing || at ? fmt(at) + " / " : ""}${total ? fmt(total) : "Voice note"}`}
        </div>
      </div>
    </div>
  );
}
