"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { confirmTwoStepAction, disableTwoStepAction, newBackupCodesAction, startTwoStepAction } from "@/app/actions/two-step";
import { PasswordField } from "./password-field";

type Props = { enabled: boolean; since: string | null; backupLeft: number; usedBackup: boolean };

const btn = "press inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold disabled:opacity-50";

function Err({ msg }: { msg: string }) {
  return msg ? (
    <p role="alert" className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
      {msg}
    </p>
  ) : null;
}

function CodeInput({ label, allowBackup = false }: { label: string; allowBackup?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      <input
        name="code"
        required
        className="field max-w-60 font-mono text-lg tracking-widest"
        inputMode={allowBackup ? "text" : "numeric"}
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={allowBackup ? 12 : 7}
        placeholder="123456"
      />
    </label>
  );
}

/** Shows backup codes once, with copy and download. */
function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Coached by ABZ backup codes\nEach code works once, if you can't use your authenticator app.\n\n${codes.join("\n")}\n`;
  return (
    <div className="space-y-3 rounded-2xl border border-gold/50 bg-gold/10 p-4">
      <p className="font-semibold text-gold">Save these backup codes now</p>
      <p className="text-sm text-mute">
        If you lose your phone, each of these lets you log in once. Keep them somewhere safe that isn&apos;t your phone, like your password manager or
        printed at home. You won&apos;t see them again.
      </p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-base" aria-label="Backup codes">
        {codes.map((c) => (
          <li key={c} className="rounded-lg bg-ink px-3 py-2 text-center tracking-wider">
            {c}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`${btn} border border-line bg-char`}
          onClick={async () => {
            await navigator.clipboard?.writeText(text).catch(() => {});
            setCopied(true);
          }}
        >
          {copied ? "Copied ✓" : "Copy codes"}
        </button>
        <a className={`${btn} border border-line bg-char`} download="coached-by-abz-backup-codes.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}>
          Download
        </a>
        <button type="button" className={`${btn} bg-gold text-ink`} onClick={onDone}>
          I&apos;ve saved them
        </button>
      </div>
    </div>
  );
}

/** Coach Settings: turn two-step login on or off, and manage backup codes. */
export function TwoStepSettings({ enabled, since, backupLeft, usedBackup }: Props) {
  const router = useRouter();
  const [setup, setSetup] = useState<{ secret: string; url: string; qr: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async <T extends { ok: boolean }>(fn: () => Promise<T>, then: (r: T) => void) => {
    setBusy(true);
    setError("");
    const r = await fn().catch(() => ({ ok: false, error: "Something went wrong. Please try again." }) as unknown as T);
    setBusy(false);
    if (!r.ok) return setError((r as unknown as { error: string }).error);
    then(r);
  };
  const submit = (fn: (fd: FormData) => Promise<{ ok: boolean }>, then: (r: never) => void) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    run(() => fn(fd), then as (r: { ok: boolean }) => void);
  };
  const finish = () => {
    setCodes(null);
    setSetup(null);
    router.refresh();
  };

  if (codes) return <BackupCodes codes={codes} onDone={finish} />;

  if (enabled)
    return (
      <div className="space-y-4">
        {usedBackup && (
          <p role="status" className="rounded-xl border border-gold/50 bg-gold/10 p-3 text-sm">
            <strong className="text-gold">You logged in with a backup code.</strong> {backupLeft === 1 ? "1 is" : `${backupLeft} are`} left. If you&apos;ve lost your
            phone, get new backup codes below, or turn two-step login off and set it up again on your new phone.
          </p>
        )}
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold uppercase text-ink">On</span>
          <span className="text-mute">
            Since {since} · {backupLeft === 1 ? "1 backup code" : `${backupLeft} backup codes`} left
          </span>
        </p>
        <p className="text-sm text-mute">When you log in, you&apos;ll type your password and then the 6-digit code from your authenticator app.</p>
        <Err msg={error} />
        <details className="rounded-xl border border-line p-3 open:pb-4">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">New backup codes</summary>
          <form onSubmit={submit(newBackupCodesAction, (r: { codes: string[] }) => setCodes(r.codes))} className="mt-2 space-y-3">
            <p className="text-sm text-mute">Your old backup codes stop working. Type a code from your app (or a backup code) to confirm.</p>
            <CodeInput label="Code" allowBackup />
            <button disabled={busy} className={`${btn} bg-gold text-ink`}>
              {busy ? "Checking…" : "Get new backup codes"}
            </button>
          </form>
        </details>
        <details className="rounded-xl border border-line p-3 open:pb-4">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Turn off two-step login</summary>
          <form onSubmit={submit(disableTwoStepAction, () => router.refresh())} className="mt-2 space-y-3">
            <p className="text-sm text-mute">Your account will only need your password again. Type it to confirm.</p>
            <PasswordField label="Your password" name="password" autoComplete="current-password" required />
            <button disabled={busy} className={`${btn} border border-warn/60 text-warn`}>
              {busy ? "Turning off…" : "Turn off"}
            </button>
          </form>
        </details>
      </div>
    );

  if (!setup)
    return (
      <div className="space-y-3">
        <p className="text-sm text-mute">
          Protects your coach account (and your clients&apos; information) if your password is ever leaked. After your password, you&apos;ll also type a
          6-digit code from an app on your phone, like Passwords on iPhone or Google Authenticator.
        </p>
        <Err msg={error} />
        <button type="button" disabled={busy} onClick={() => run(startTwoStepAction, (r) => setSetup(r as never))} className={`${btn} bg-gold text-ink`}>
          {busy ? "One moment…" : "Set up two-step login"}
        </button>
      </div>
    );

  const grouped = setup.secret.match(/.{1,4}/g)!.join(" ");
  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <h3 className="font-semibold">1. Add Coached by ABZ to your authenticator app</h3>
        <p className="text-sm text-mute">On this phone, tap the button. On iPhone it opens Passwords; otherwise pick your authenticator app.</p>
        <a href={setup.url} className={`${btn} bg-gold text-ink`}>
          Add to authenticator app
        </a>
        <div className="flex flex-wrap items-start gap-4 pt-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR code to add Coached by ABZ to an authenticator app" width={152} height={152} className="rounded-xl bg-white p-1.5" />
          <div className="min-w-0 flex-1 space-y-2 text-sm text-mute">
            <p>Using a different device? Scan this QR code with it.</p>
            <p>Or type this setup key into the app:</p>
            <p className="select-all break-words rounded-lg bg-ink px-3 py-2 font-mono text-base tracking-wider text-bone" aria-label={`Setup key ${setup.secret.split("").join(" ")}`}>
              {grouped}
            </p>
          </div>
        </div>
      </section>
      <form onSubmit={submit(confirmTwoStepAction, (r: { codes: string[] }) => setCodes(r.codes))} className="space-y-3">
        <h3 className="font-semibold">2. Type the code it shows</h3>
        <CodeInput label="6-digit code" />
        <Err msg={error} />
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} className={`${btn} bg-gold text-ink`}>
            {busy ? "Checking…" : "Turn on two-step login"}
          </button>
          <button type="button" className={`${btn} text-mute`} onClick={() => setSetup(null)}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
