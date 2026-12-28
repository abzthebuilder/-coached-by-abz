/**
 * Unfinished check-in answers, kept on the client's own phone (localStorage) so nothing is lost
 * if they tap another tab halfway through. Never sent anywhere until they press Submit.
 * Cleared when the check-in is sent or they log out. Browser-only: call from effects/handlers.
 */
const PREFIX = "abz-checkin-draft:";
/** Long enough to cover a monthly check-in, short enough that an abandoned draft doesn't linger. */
const MAX_AGE_MS = 35 * 24 * 60 * 60 * 1000;

export type CheckInDraft = { savedAt: number; values: Record<string, string> };

export function saveCheckInDraft(profileId: string, form: HTMLFormElement) {
  const values: Record<string, string> = {};
  for (const [k, v] of new FormData(form)) if (typeof v === "string" && v.trim() !== "") values[k] = v;
  try {
    if (Object.keys(values).length === 0) localStorage.removeItem(PREFIX + profileId);
    else localStorage.setItem(PREFIX + profileId, JSON.stringify({ savedAt: Date.now(), values } satisfies CheckInDraft));
  } catch {
    // Storage full or blocked (e.g. private browsing): the form still works, it just isn't kept.
  }
}

export function loadCheckInDraft(profileId: string): CheckInDraft | null {
  try {
    const raw = localStorage.getItem(PREFIX + profileId);
    if (!raw) return null;
    const d = JSON.parse(raw) as CheckInDraft;
    if (typeof d?.savedAt !== "number" || !d.values || Date.now() - d.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(PREFIX + profileId);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

/** Puts saved answers back into the (uncontrolled) form fields. */
export function applyCheckInDraft(form: HTMLFormElement, d: CheckInDraft) {
  for (const [name, value] of Object.entries(d.values)) {
    for (const el of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(`[name="${CSS.escape(name)}"]`)) {
      if (el instanceof HTMLInputElement && el.type === "radio") el.checked = el.value === value;
      else el.value = value;
    }
  }
}

export function clearCheckInDraft(profileId: string) {
  try {
    localStorage.removeItem(PREFIX + profileId);
  } catch {}
}

/** On log out: remove every check-in draft on this phone, whoever's it was. */
export function clearAllCheckInDrafts() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
  } catch {}
}
