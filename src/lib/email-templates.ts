// Branded emails. They never include health information: only a short note and a link to log in.
import type { Email } from "./email";
import { GOLD } from "./brand";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const first = (name: string) => name.trim().split(/\s+/)[0] || "there";

/** `signed`: written as ABZ, so it ends with his photo and name (the photo comes from the website, so it
 *  shows wherever the email client loads images, and is simply left out where it doesn't). */
function layout(
  to: string,
  subject: string,
  lines: string[],
  cta: { label: string; url: string },
  footnote?: string,
  signed = false,
): Email {
  // The grey line inboxes show under the subject: the first real sentence, not "Coached by ABZ Hi Alex".
  const preview = lines.find((l) => !/^Hi\b/.test(l)) ?? lines[0] ?? "";
  let origin = "";
  try {
    origin = new URL(cta.url).origin;
  } catch {}
  const signature = signed
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:2px 0 8px"><tr>${
        origin
          ? `<td style="padding-right:12px"><img src="${esc(origin)}/images/abz-avatar.jpg" width="40" height="40" alt="" style="display:block;width:40px;height:40px;border-radius:20px;border:1px solid ${GOLD}"></td>`
          : ""
      }<td style="font-size:15px;line-height:1.3;color:#f4efe4;font-weight:700">ABZ<br><span style="font-weight:400;font-size:13px;color:#918b80">Your coach</span></td></tr></table>`
    : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(subject)}</title></head><body style="margin:0;background:#0b0a08;font-family:Helvetica,Arial,sans-serif;color:#f4efe4">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0a08;padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#161411;border:1px solid #312e28;border-radius:16px">
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:700;letter-spacing:1px;text-transform:uppercase">Coached by <span style="color:${GOLD}">ABZ</span></td></tr>
<tr><td style="padding:8px 28px;font-size:16px;line-height:1.55;color:#d6d0c4">${lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join("")}${signature}</td></tr>
<tr><td style="padding:6px 28px 28px"><a href="${esc(cta.url)}" style="display:inline-block;background:${GOLD};color:#0b0a08;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:12px">${esc(cta.label)}</a>
${footnote ? `<p style="margin:18px 0 0;font-size:13px;color:#918b80">${esc(footnote)}</p>` : ""}</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#6b6b6b">Coached by ABZ</p>
</td></tr></table></body></html>`;
  const text = `${lines.join("\n\n")}${signed ? "\n\nABZ" : ""}\n\n${cta.label}: ${cta.url}${footnote ? `\n\n${footnote}` : ""}\n\nCoached by ABZ`;
  return { to, subject, html, text };
}

const list = (names: string[], max = 8) =>
  names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} and ${names.length - max} more`;

export type WeekSummary = {
  checkedIn: string[];
  needsReply: string[];
  overdue: string[];
  quiet: string[];
  newLeads: number;
};

export const emails = {
  /** Monday morning, to the coach. Names only, never any health details. */
  weekSummary: (to: string, w: WeekSummary, link: string) => {
    const lines = ["Here's your week at a glance."];
    lines.push(w.checkedIn.length ? `Checked in last week (${w.checkedIn.length}): ${list(w.checkedIn)}.` : "Nobody checked in last week.");
    if (w.needsReply.length) lines.push(`Waiting for your reply (${w.needsReply.length}): ${list(w.needsReply)}.`);
    if (w.overdue.length) lines.push(`Check-in overdue (${w.overdue.length}): ${list(w.overdue)}.`);
    if (w.quiet.length) lines.push(`Gone quiet, nothing logged for 4+ days (${w.quiet.length}): ${list(w.quiet)}. Worth a message.`);
    if (w.newLeads) lines.push(`${w.newLeads === 1 ? "1 new application is" : `${w.newLeads} new applications are`} waiting for you.`);
    if (!w.needsReply.length && !w.overdue.length && !w.quiet.length && !w.newLeads) lines.push("Nothing needs you right now. Have a good week.");
    return layout(to, "Your Monday summary", lines, { label: "Open my dashboard", url: link }, "You get this every Monday morning.");
  },
  leadsWaiting: (to: string, names: string[], link: string) =>
    layout(
      to,
      names.length === 1 ? `${names[0]}'s application is still waiting` : `${names.length} applications are still waiting`,
      [
        names.length === 1
          ? `${names[0]} applied over 2 days ago and hasn't heard back yet.`
          : `These people applied over 2 days ago and haven't heard back yet: ${list(names)}.`,
        "A quick reply, even a no, keeps them warm.",
      ],
      { label: names.length === 1 ? "Open application" : "Open applications", url: link },
    ),
  /** To the site owner when something breaks. Technical details only, no client data. */
  errorAlert: (to: string, e: { message: string; where: string; when: string; ref?: string }, link: string) =>
    layout(
      to,
      `Something went wrong on your website`,
      [
        `An error happened at ${e.where} (${e.when}).`,
        `Error: ${e.message}`,
        ...(e.ref ? [`Reference: ${e.ref}`] : []),
        "If it keeps happening, or people tell you something isn't working, pass this email on to whoever looks after the site. Railway's logs will have the full details.",
      ],
      { label: "Open the website", url: link },
      "You get at most one email per problem per hour.",
    ),

  invite: (to: string, name: string, link: string) =>
    layout(
      to,
      "Your Coached by ABZ account is ready to set up",
      [`Hi ${first(name)},`, "Welcome to Coached by ABZ. Tap the button below to set your password and open your client portal."],
      { label: "Set up my account", url: link },
      "This link works once and expires in 14 days. If you weren't expecting this email, you can ignore it.",
      true,
    ),
  reset: (to: string, name: string, link: string, hours: number) =>
    layout(
      to,
      "Reset your Coached by ABZ password",
      [`Hi ${first(name)},`, "Tap the button below to choose a new password."],
      { label: "Choose a new password", url: link },
      `This link works once and expires in ${hours} hours. If you didn't ask for this, you can ignore this email and your password won't change.`,
    ),
  coachReplied: (to: string, name: string, link: string) =>
    layout(
      to,
      "ABZ replied to your check-in",
      [`Hi ${first(name)},`, "I've replied to your check-in. Log in to read it."],
      { label: "Read my reply", url: link },
      undefined,
      true,
    ),
  checkInSubmitted: (to: string, clientName: string, link: string) =>
    layout(to, `New check-in from ${clientName}`, [`${clientName} has submitted a check-in.`], { label: "Open check-in", url: link }),
  clientReplied: (to: string, clientName: string, link: string) =>
    layout(to, `${clientName} replied to your message`, [`${clientName} has replied on their check-in.`], { label: "Open conversation", url: link }),
  newLead: (to: string, applicantName: string, link: string) =>
    layout(to, `New application from ${applicantName}`, [`${applicantName} has applied for online coaching.`], { label: "Open application", url: link }),
  test: (to: string, link: string) =>
    layout(to, "Test email from Coached by ABZ", ["Emails from your website are working.", "Invites, password resets, check-in reminders and replies will now arrive by email."], {
      label: "Open my dashboard",
      url: link,
    }),
  reminder: (to: string, name: string, link: string) =>
    layout(
      to,
      "Your check-in is due tomorrow",
      [`Hi ${first(name)},`, "Just a reminder that your check-in is due tomorrow. It only takes a few minutes and helps me keep your plan on track."],
      { label: "Start my check-in", url: link },
      undefined,
      true,
    ),
};
