import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import { ButtonLink, Logo, cx } from "./ui";
import type { SiteLinks } from "@/lib/settings";
import { social } from "@/content/site";
import { MobileMenu } from "./mobile-menu";

const NAV = [
  { href: "/coaching", label: "Coaching" },
  { href: "/about", label: "About" },
  { href: "/get-started", label: "Get started" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" aria-label="Coached by ABZ home">
          <Logo serif className="text-[1.625rem]" />
        </Link>
        <nav className="hidden items-center gap-6 text-sm md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-mute hover:text-bone">
              {n.label}
            </Link>
          ))}
          <ButtonLink href="/login" variant="outline" className="min-h-10 px-4 text-sm">
            Client Login
          </ButtonLink>
        </nav>
        <MobileMenu items={[...NAV, { href: "/login", label: "Client Login" }]} />
      </div>
    </header>
  );
}

export function CtaButtons({ links, className, stacked }: { links: SiteLinks; className?: string; stacked?: boolean }) {
  return (
    <div className={cx("flex flex-col gap-3", !stacked && "sm:flex-row sm:flex-wrap", className)}>
      <ButtonLink href={links.applyUrl} external={links.applyExternal} variant="gold">
        Apply for Online Coaching
      </ButtonLink>
      <ButtonLink href="/login" variant="ghost">
        Client Login
      </ButtonLink>
    </div>
  );
}

export function SiteFooter({ links }: { links: SiteLinks }) {
  return (
    <footer className="border-t border-line/60 bg-char">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.2fr_1fr]">
        <div>
          <Logo serif className="text-3xl" />
          <p className="mt-3 max-w-sm text-sm text-mute">
            Online coaching to help you build muscle, lose fat, get stronger and feel more confident.
          </p>
          {(social.instagram || social.youtube) && (
            <div className="mt-4 flex flex-wrap gap-x-6">
              {social.instagram && (
                <a
                  href={`https://www.instagram.com/${social.instagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Instagram: @${social.instagram}`}
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
                  </svg>
                  @{social.instagram}
                </a>
              )}
              {social.youtube && (
                <a
                  href={`https://www.youtube.com/@${social.youtube}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`YouTube: @${social.youtube}`}
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                    <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
                    <path d="M10 9.2v5.6l4.8-2.8L10 9.2Z" fill="currentColor" stroke="none" />
                  </svg>
                  YouTube
                </a>
              )}
            </div>
          )}
        </div>
        <CtaButtons links={links} stacked />
      </div>
      <div className="border-t border-line/60 py-5 text-center text-xs text-faint">
        © {new Date().getFullYear()} Coached by ABZ ·{" "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-bone">
          Privacy policy
        </Link>{" "}
        ·{" "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-bone">
          Terms
        </Link>
      </div>
    </footer>
  );
}

const publicDir = path.join(process.cwd(), "public", "images");

export function hasPhoto(photo: { file: string }): boolean {
  return fs.existsSync(path.join(publicDir, photo.file));
}

/** Shows one of the coach's own gym photos from /public/images, or a branded panel if it hasn't been added yet. */
export function GymPhoto({
  photo,
  className,
  priority,
  optional,
  sizes = "(min-width: 768px) 50vw, 100vw",
}: {
  photo: { file: string; alt: string; position?: string };
  className?: string;
  priority?: boolean;
  /** Render nothing (instead of a branded placeholder) when the photo hasn't been added. */
  optional?: boolean;
  sizes?: string;
}) {
  const exists = hasPhoto(photo);
  if (!exists && optional) return null;
  return (
    <div className={cx("relative overflow-hidden rounded-2xl bg-char-2", className)}>
      {exists ? (
        <Image
          src={`/images/${photo.file}`}
          alt={photo.alt}
          fill
          priority={priority}
          sizes={sizes}
          className="object-cover"
          style={photo.position ? { objectPosition: photo.position } : undefined}
        />
      ) : (
        <div
          role="img"
          aria-label={photo.alt}
          className="absolute inset-0 flex items-end bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.28),transparent_60%),linear-gradient(160deg,#1c1c1c,#0a0a0a)] p-5"
        >
          <span className="font-display text-6xl uppercase leading-none text-gold/20">ABZ</span>
        </div>
      )}
    </div>
  );
}
