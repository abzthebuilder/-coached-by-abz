import type { SVGProps } from "react";
import { cx } from "@/lib/cx";

/** Small line icons in the app's style (24px grid, round caps). Decorative: give the control its own text. */
function Svg({ size = 20, children, className, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      className={cx("shrink-0", className)}
      {...rest}
    >
      {children}
    </svg>
  );
}

export const ChevronLeft = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="m15 18-6-6 6-6" />
  </Svg>
);
export const ChevronRight = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="m9 18 6-6-6-6" />
  </Svg>
);
export const ArrowRight = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);
export const Check = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg strokeWidth={2.5} {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);
export const Close = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);
export const Calendar = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18" />
  </Svg>
);
export const Share = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </Svg>
);
/** The Today tiles' icons. */
export const ICON_PATHS = {
  workout: "M3 10v4M6 7v10M9 12h6M18 7v10M21 10v4M6 12h3M15 12h3",
  food: "M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 21V3c-2 1-3 3.5-3 7 0 2 1 3 3 3",
  steps: "M8 20c-1.5 0-2.5-1-2.5-3s1-3.5 2.5-3.5S10.5 15 10.5 17 9.5 20 8 20ZM16 13c-1.5 0-2.5-1-2.5-3s1-3.5 2.5-3.5 2.5 1.5 2.5 3.5-1 3-2.5 3ZM6 11h4M14 4h4",
  checkin: "M5 4h14v16l-3-2-3 2-3-2-3 2-2-1.3V4ZM9 9h6M9 13h4",
} as const;
export const PathIcon = ({ d, ...p }: SVGProps<SVGSVGElement> & { size?: number; d: string }) => (
  <Svg strokeWidth={1.9} {...p}>
    <path d={d} />
  </Svg>
);
export const Plus = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const ChevronDown = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
export const Pin = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6Z" />
  </Svg>
);
export const Bell = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </Svg>
);
export const Mic = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4" />
  </Svg>
);
export const Camera = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <rect x="3" y="6" width="18" height="14" rx="3" />
    <circle cx="12" cy="13" r="3.5" />
    <path d="M9 6l1.5-2h3L15 6" />
  </Svg>
);
