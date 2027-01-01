import { Anton } from "next/font/google";

/** Bold headline font, the same as ABZ's Instagram: the public site, login pages, client app and coach
 *  dashboard all use it (loaded once in the root layout). Generated images use the same font from
 *  assets/fonts (src/lib/brand-font.ts). */
export const headingFont = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-heading",
  display: "swap",
});
