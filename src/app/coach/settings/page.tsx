import { requireCoach } from "@/lib/auth";
import { getIntake, getSiteLinks, getStepsShortcutUrl } from "@/lib/settings";
import { deleteSavedReplyAction, saveIntakeAction, saveSiteLinksAction, saveStepsShortcutAction } from "@/app/actions/coach";
import { ConfirmButton } from "@/components/confirm-button";
import { db } from "@/lib/db";
import { ActionForm, SubmitButton } from "@/components/form";
import { Card, CardTitle, Field, PageHeader } from "@/components/ui";
import { ChangePasswordForm } from "@/components/change-password";
import { NotificationsCard } from "@/components/notifications-card";
import { vapidPublicKey } from "@/lib/push";
import { communityFor } from "@/lib/community";
import { emailSetup } from "@/lib/email";
import { EmailTestButton } from "@/components/email-test";
import { fmtDay, todayIn } from "@/lib/dates";
import { TwoStepSettings } from "@/components/two-step-settings";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ setup?: string; backup?: string }> }) {
  const coach = await requireCoach();
  const [links, publicKey, community, saved, shortcutUrl, intake] = await Promise.all([
    getSiteLinks(),
    vapidPublicKey(),
    communityFor(coach),
    db.savedReply.findMany({ where: { coachId: coach.id }, orderBy: { title: "asc" } }),
    getStepsShortcutUrl(),
    getIntake(),
  ]);
  const sp = await searchParams;
  const mail = emailSetup();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Settings" />
      <nav aria-label="On this page" className="-mt-2 flex flex-wrap gap-2">
        {(
          [
            ["#new-clients", "New clients"],
            ["#application-form", "Application form"],
            ["#notifications", "Notifications"],
            ["#emails", "Emails"],
            ["#saved-replies", "Saved replies"],
            ["#steps-shortcut", "Steps Shortcut"],
            ["#two-step", "Two-step login"],
            ["#password", "Password"],
          ] as const
        ).map(([href, label]) => (
          <a key={href} href={href} className="flex min-h-11 items-center rounded-full border border-line bg-char px-3.5 text-sm text-mute hover:border-gold/60 hover:text-bone">
            {label}
          </a>
        ))}
      </nav>
      {sp.setup && (
        <div role="status" className="rounded-xl border border-gold/50 bg-gold/10 p-4 text-sm">
          <strong className="text-gold">Coach account created.</strong> Setup is now closed. Delete the SETUP_TOKEN variable in Railway,
          then check how you&apos;d like people to apply below.
        </div>
      )}
      <Card id="new-clients" className="scroll-mt-20">
        <CardTitle eyebrow="Public website" title="Taking new clients?" />
        <p className="mb-4 text-sm text-mute">Shown with a small gold dot near the Apply buttons on the website. People can still apply either way.</p>
        <ActionForm action={saveIntakeAction} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="sr-only">Taking new clients?</legend>
            {(
              [
                ["open", "Taking new clients", "The website says “Taking new clients”."],
                ["waitlist", "Full, waitlist open", "The website says you’re full and that applicants join a waitlist."],
              ] as const
            ).map(([value, title, desc]) => (
              <label key={value} className="flex gap-3 rounded-xl border border-line bg-char-2 p-3 has-checked:border-gold">
                <input type="radio" name="intake" value={value} defaultChecked={intake === value} className="mt-1 h-5 w-5 accent-[#d4af37]" />
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-mute">{desc}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <SubmitButton className="w-full">Save</SubmitButton>
        </ActionForm>
      </Card>
      <Card id="application-form" className="scroll-mt-20">
        <CardTitle eyebrow="Public website" title="Application form" />
        <p className="mb-4 text-sm text-mute">Where the Apply for Online Coaching buttons go. Changes go live straight away.</p>
        <ActionForm action={saveSiteLinksAction} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="sr-only">Application form</legend>
            {(
              [
                ["builtin", "Your own form (recommended)", "Applications appear in Leads, with the health questions and consent included."],
                ["tally", "Tally form", "Applications go to Tally. You'll need to invite people by hand."],
              ] as const
            ).map(([value, title, desc]) => (
              <label key={value} className="flex gap-3 rounded-xl border border-line bg-char-2 p-3 has-checked:border-gold">
                <input type="radio" name="applyMode" value={value} defaultChecked={links.applyMode === value} className="mt-1 h-5 w-5 accent-[#d4af37]" />
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-mute">{desc}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <Field label="Tally form link (only used if Tally is selected)">
            <input className="field" name="tallyUrl" type="url" defaultValue={links.tallyUrl} placeholder="https://tally.so/r/…" />
          </Field>
          <SubmitButton className="w-full">Save</SubmitButton>
        </ActionForm>
      </Card>
      <Card id="notifications" className="scroll-mt-20">
        <CardTitle eyebrow="This phone" title="Notifications" />
        <p className="mb-3 text-sm text-mute">Get a notification for new applications, check-ins and replies, and community messages.</p>
        <NotificationsCard publicKey={publicKey} communityNotify={(community?.member?.notify as "all" | "coach" | "off") ?? "all"} />
      </Card>
      <Card id="emails" className="scroll-mt-20">
        <CardTitle eyebrow="Website" title="Emails" />
        {mail.on ? (
          <p className="mb-3 text-sm text-mute">
            Invites, password resets, check-in reminders and replies are emailed from <strong className="text-bone break-all">{mail.from}</strong>
            {mail.replyTo && (
              <>
                {" "}
                (replies go to <strong className="text-bone break-all">{mail.replyTo}</strong>)
              </>
            )}
            .
          </p>
        ) : (
          <p className="mb-3 text-sm text-mute">
            Emails are off, so invite and password reset links have to be copied and sent by hand. Turn them on by adding RESEND_API_KEY and EMAIL_FROM
            in Railway.
          </p>
        )}
        {mail.problems.length > 0 && mail.on && (
          <ul className="mb-3 space-y-1 rounded-xl bg-char-2 p-3 text-sm text-warn">
            {mail.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {(mail.on || process.env.EMAIL_DEV_LOG) && <EmailTestButton />}
      </Card>
      <Card id="saved-replies" className="scroll-mt-20">
        <CardTitle eyebrow="Check-ins" title="Saved replies" />
        {saved.length === 0 ? (
          <p className="text-sm text-mute">
            None yet. When you reply to a check-in, tap <strong className="text-bone">Save for next time</strong> to keep a reply you&apos;ll use again.
          </p>
        ) : (
          <ul className="divide-y divide-line/60">
            {saved.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-semibold [overflow-wrap:anywhere]">{r.title}</div>
                  <p className="line-clamp-3 whitespace-pre-line text-sm text-mute [overflow-wrap:anywhere]">{r.body}</p>
                </div>
                <form action={deleteSavedReplyAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <ConfirmButton message={`Delete the saved reply “${r.title}”?`} className="min-h-11 shrink-0 px-2 text-sm text-mute hover:text-warn">
                    Delete
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card id="steps-shortcut" className="scroll-mt-20">
        <CardTitle eyebrow="Clients' iPhones" title="Steps Shortcut" />
        <p className="mb-4 text-sm text-mute">
          {shortcutUrl
            ? "Clients see an Add the Shortcut button on their Account page, so they don't have to build it themselves."
            : "Add your shared Shortcut and clients get a one-tap Add the Shortcut button instead of building it themselves."}
        </p>
        <ActionForm action={saveStepsShortcutAction} className="space-y-3">
          <Field label="Shortcut iCloud link">
            <input className="field" name="shortcutUrl" type="url" inputMode="url" defaultValue={shortcutUrl ?? ""} placeholder="https://www.icloud.com/shortcuts/…" />
          </Field>
          <SubmitButton className="w-full">Save</SubmitButton>
        </ActionForm>
        <details className="mt-4 rounded-xl bg-char-2 p-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">How to make the link (once, on your iPhone)</summary>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-mute marker:font-semibold marker:text-gold">
            <li>
              Open the <strong className="text-bone">Shortcuts</strong> app and tap <strong className="text-bone">+</strong>.
            </li>
            <li>
              Add <strong className="text-bone">Find Health Samples</strong>. Set the type to <strong className="text-bone">Steps</strong>, add the filter{" "}
              <strong className="text-bone">Start Date is Today</strong>, and set <strong className="text-bone">Group By</strong> to{" "}
              <strong className="text-bone">Day</strong>.
            </li>
            <li>
              Add <strong className="text-bone">Get Contents of URL</strong>. In the link box type <span className="break-all font-mono text-bone">https://coachedbyabz.com/api/steps/link</span>.
              Tap the arrow to show more: Method <strong className="text-bone">POST</strong>, Request Body <strong className="text-bone">Form</strong>, add a
              Text field called <strong className="text-bone">steps</strong> set to <strong className="text-bone">Health Samples</strong>.
            </li>
            <li>
              Name it <strong className="text-bone">Send steps to ABZ</strong>.
            </li>
            <li>
              Make the link a question, so each client puts in their own: open the shortcut&apos;s details (the <strong className="text-bone">ⓘ</strong>{" "}
              button, or tap its name at the top), go to <strong className="text-bone">Setup</strong>, tap <strong className="text-bone">Add Question</strong>,
              then tap the link box. Make the question: <em>Paste your private link from the ABZ app</em>.
            </li>
            <li>
              Tap <strong className="text-bone">Share</strong> → <strong className="text-bone">Copy iCloud Link</strong>, paste it above and tap Save.
            </li>
          </ol>
          <p className="mt-2 text-xs text-faint">Menus move a little between iPhone updates. If you can&apos;t see Setup, look for Import Questions in the shortcut&apos;s details.</p>
        </details>
      </Card>
      <Card id="two-step" className="scroll-mt-20">
        <CardTitle eyebrow="Your login" title="Two-step login" />
        <TwoStepSettings
          enabled={!!coach.totpEnabledAt}
          since={coach.totpEnabledAt ? fmtDay(todayIn(coach.timezone, coach.totpEnabledAt), { year: true }) : null}
          backupLeft={coach.totpBackupCodes.length}
          usedBackup={sp.backup === "used"}
        />
      </Card>
      <Card id="password" className="scroll-mt-20">
        <CardTitle eyebrow="Your login" title="Change password" />
        <ChangePasswordForm minLength={12} />
      </Card>
    </div>
  );
}
