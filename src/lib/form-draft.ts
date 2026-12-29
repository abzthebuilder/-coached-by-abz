/**
 * Unfinished form answers kept on the person's own device (localStorage), so a reload, a phone call
 * or tapping away doesn't lose them. Nothing here is sent anywhere: the form is only sent on submit.
 * Browser-only: call from effects and event handlers.
 */
export type Draft = { savedAt: number; values: Record<string, string>; extra?: Record<string, string> };

/** Text and choices from the form, leaving out hidden inputs and any names in `skip`. */
export function readDraftValues(form: HTMLFormElement, skip: readonly string[] = []) {
  const values: Record<string, string> = {};
  const hidden = new Set([...form.querySelectorAll<HTMLInputElement>("input[type=hidden]")].map((i) => i.name));
  for (const [k, v] of new FormData(form)) {
    if (typeof v !== "string" || v.trim() === "" || skip.includes(k) || hidden.has(k)) continue;
    values[k] = v;
  }
  return values;
}

export function saveDraft(key: string, values: Record<string, string>, extra?: Record<string, string>) {
  try {
    if (Object.keys(values).length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), values, extra } satisfies Draft));
  } catch {
    // Storage full or blocked (e.g. private browsing): the form still works, it just isn't kept.
  }
}

export function loadDraft(key: string, maxAgeMs: number): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    if (typeof d?.savedAt !== "number" || !d.values || typeof d.values !== "object" || Date.now() - d.savedAt > maxAgeMs) {
      localStorage.removeItem(key);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

/** Puts saved answers back into the form's own (uncontrolled) fields. Hidden inputs are left alone. */
export function applyDraftValues(form: HTMLFormElement, values: Record<string, string>, skip: readonly string[] = []) {
  for (const [name, value] of Object.entries(values)) {
    if (skip.includes(name)) continue;
    for (const el of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(`[name="${CSS.escape(name)}"]`)) {
      if (el instanceof HTMLInputElement && el.type === "hidden") continue;
      if (el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox")) el.checked = el.value === value;
      else el.value = value;
    }
  }
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function clearDraftsStartingWith(prefix: string) {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) localStorage.removeItem(k);
  } catch {}
}

export const DAY_MS = 24 * 60 * 60 * 1000;
