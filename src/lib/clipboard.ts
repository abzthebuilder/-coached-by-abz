/**
 * Puts text on the clipboard. Uses the Clipboard API where the browser has it; if that's missing or refused
 * (older phones, in-app browsers like Instagram's), selects the given box and copies that instead. Returns
 * false if both failed, so the page can say so instead of leaving an old value on the clipboard.
 * Call it straight from the tap, so the phone still treats it as the person's action.
 */
export async function copyText(text: string, field?: HTMLTextAreaElement | HTMLInputElement | null): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to selecting the box
    }
  }
  if (!field) return false;
  field.focus();
  field.setSelectionRange(0, field.value.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}
