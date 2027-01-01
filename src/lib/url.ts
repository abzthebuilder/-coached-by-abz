// The site's public address, used in emails and links sent outside the app.
// Trimmed, because a value pasted into Railway can carry a stray space or line break, which would break every link.
export function publicBaseUrl(): string | null {
  const app = process.env.APP_URL?.trim();
  if (app) return app.replace(/\/+$/, "");
  const domain = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (domain) return `https://${domain}`;
  return null;
}
