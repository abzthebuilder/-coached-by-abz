"use client";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { confirmTwoStepAction, disableTwoStepAction, newBackupCodesAction, startTwoStepAction } from "@/app/actions/two-step";
import { PasswordField } from "./password-field";
import { copyText } from "@/lib/clipboard";
import { Check } from "./icons";
import { cx } from "@/lib/cx";
import { useFitHeight } from "@/lib/use-fit-height";

type Props = { enabled: boolean; since: string | null; backupLeft: number; usedBackup: boolean };

const btn = "press inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold disabled:opacity-50";

type Where = "start" | "confirm" | "backup" | "off";

function Err({ id, msg }: { id?: string; msg: string }) {
  return msg ? (
    <p id={id} role="alert" className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
      {msg}
    </p>
  ) : null;
}

/** A code box, with its error underneath and linked to it, so screen readers read them together. */
function CodeInput({ label, allowBackup = false, error }: { label: string; allowBackup?: boolean; error: string }) {
  const id = useId();
  return (
    <div className="space-y-2">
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
          maxLength={allowBackup ? 14 : 9}
          placeholder="123456"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
        />
      </label>
      <Err id={`${id}-err`} msg={error} />
    </div>
  );
}

/** A copy button that says whether it worked, and how to copy by hand if the phone refused. */
function CopyButton({ text, label, field }: { text: string; label: string; field?: React.RefObject<HTMLTextAreaElement | null> }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        className={cx(btn, "border bg-char", status === "copied" ? "border-gold text-gold" : "border-line")}
        onClick={async () => setStatus((await copyText(text, field?.current)) ? "copied" : "failed")}
      >
        {status === "copied" ? (
          <>
            <Check size={16} className="mr-1.5" />
            Copied
          </>
        ) : (
          label
        )}
      </button>
      <span role="status" className="text-xs text-warn">
        {status === "failed" ? "Your phone didn't let me copy. Press and hold the text, then Copy." : ""}
      </span>
    </span>
  );
}

/** Shows backup codes once, with copy and download. */
function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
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
      <div className="flex flex-wrap items-start gap-2">
        <CopyButton text={text} label="Copy codes" />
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
  const [failed, setFailed] = useState<{ where: Where; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const keyBox = useRef<HTMLTextAreaElement>(null);
  useFitHeight(keyBox, setup?.secret ?? "");
  const errorFor = (where: Where) => (failed?.where === where ? failed.msg : "");

  const run = async <T extends { ok: boolean }>(where: Where, fn: () => Promise<T>, then: (r: T) => void, form?: HTMLFormElement) => {
    setBusy(true);
    setFailed(null);
    const r = await fn().catch(() => ({ ok: false, error: "Something went wrong. Please try again." }) as unknown as T);
    setBusy(false);
    if (!r.ok) {
      setFailed({ where, msg: (r as unknown as { error: string }).error });
      // Put the cursor back in the box to fix, with its text selected, ready to type again.
      requestAnimationFrame(() => {
        const box = form?.querySelector<HTMLInputElement>("input[name=code], input[name=password]");
        box?.focus();
        box?.select();
      });
      return;
    }
    then(r);
  };
  const submit = (where: Where, fn: (fd: FormData) => Promise<{ ok: boolean }>, then: (r: never) => void) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    run(where, () => fn(fd), then as (r: { ok: boolean }) => void, form);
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
          <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-ink">On</span>
          <span className="text-mute">
            Since {since} · {backupLeft === 1 ? "1 backup code" : `${backupLeft} backup codes`} left
          </span>
        </p>
        <p className="text-sm text-mute">When you log in, you&apos;ll type your password and then the 6-digit code from your authenticator app.</p>
        <details className="rounded-xl border border-line p-3 open:pb-4">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">New backup codes</summary>
          <form onSubmit={submit("backup", newBackupCodesAction, (r: { codes: string[] }) => setCodes(r.codes))} className="mt-2 space-y-3">
            <p className="text-sm text-mute">Your old backup codes stop working. Type a code from your app (or a backup code) to confirm.</p>
            <CodeInput label="Code" allowBackup error={errorFor("backup")} />
            <button disabled={busy} className={`${btn} bg-gold text-ink`}>
              {busy ? "Checking…" : "Get new backup codes"}
            </button>
          </form>
        </details>
        <details className="rounded-xl border border-line p-3 open:pb-4">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Turn off two-step login</summary>
          <form onSubmit={submit("off", disableTwoStepAction, () => router.refresh())} className="mt-2 space-y-3">
            <p className="text-sm text-mute">Your account will only need your password again. Type it to confirm.</p>
            <PasswordField
              label="Your password"
              name="password"
              autoComplete="current-password"
              required
              aria-invalid={errorFor("off") ? true : undefined}
              aria-describedby={errorFor("off") ? "two-step-off-err" : undefined}
            />
            <Err id="two-step-off-err" msg={errorFor("off")} />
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
        <Err msg={errorFor("start")} />
        <button type="button" disabled={busy} onClick={() => run("start", startTwoStepAction, (r) => setSetup(r as never))} className={`${btn} bg-gold text-ink`}>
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
          <div className="min-w-[13rem] flex-1 space-y-2 text-sm text-mute">
            <p>Using a different device? Scan this QR code with it.</p>
            <label htmlFor="two-step-key" className="block">
              Or type this setup key into the app:
            </label>
            <textarea
              id="two-step-key"
              ref={keyBox}
              readOnly
              rows={1}
              value={grouped}
              onFocus={(e) => e.currentTarget.select()}
              aria-describedby="two-step-key-spelled"
              className="block w-full resize-none overflow-hidden rounded-lg border-0 bg-ink px-3 py-2 font-mono text-base tracking-wider text-bone"
            />
            <span id="two-step-key-spelled" className="sr-only">
              Spelled out: {setup.secret.split("").join(" ")}
            </span>
            <CopyButton text={setup.secret} label="Copy key" field={keyBox} />
          </div>
        </div>
      </section>
      <form onSubmit={submit("confirm", confirmTwoStepAction, (r: { codes: string[] }) => setCodes(r.codes))} className="space-y-3">
        <h3 className="font-semibold">2. Type the code it shows</h3>
        <CodeInput label="6-digit code" error={errorFor("confirm")} />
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
