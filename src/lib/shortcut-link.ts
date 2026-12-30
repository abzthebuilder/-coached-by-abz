/**
 * The coach's shared iPhone Shortcut: an iCloud link like https://www.icloud.com/shortcuts/<32 hex characters>.
 * Only that exact shape is accepted, because it becomes a button on every client's Account page.
 */
const ICLOUD = /^https?:\/\/(?:www\.)?icloud\.com\/shortcuts\/([0-9a-f]{32})\/?(?:[?#].*)?$/i;

export function parseShortcutLink(raw: string): { ok: true; url: string | null } | { ok: false } {
  const v = raw.trim();
  if (!v) return { ok: true, url: null }; // empty clears it
  const m = ICLOUD.exec(v);
  return m ? { ok: true, url: `https://www.icloud.com/shortcuts/${m[1].toLowerCase()}` } : { ok: false };
}
