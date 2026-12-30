import { cx } from "@/lib/cx";

/** ABZ's face, as a small round photo. Decorative: always sits next to the name "ABZ". */
export function CoachAvatar({ size = 40, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 10 KB file, already the right size
    <img
      src="/images/abz-avatar.jpg"
      alt=""
      width={size}
      height={size}
      decoding="async"
      className={cx("shrink-0 rounded-full object-cover ring-1 ring-gold/60", className)}
      style={{ width: size, height: size }}
    />
  );
}
