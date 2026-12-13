const NAME_SUFFIX = /^(jr|sr|ii|iii|iv|vi|phd|md|esq)\.?,?$/i;

/** "Christopher Alexander Montgomery III" → "Christopher M." (skips Jr, III and the like). */
export function defaultDisplayName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  while (rest.length > 1 && NAME_SUFFIX.test(rest[rest.length - 1])) rest.pop();
  const last = rest.pop()?.replace(/,$/, "");
  const initial = last ? Array.from(last)[0] : "";
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}
