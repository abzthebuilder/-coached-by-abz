import { Cormorant_Garamond } from "next/font/google";

/** Elegant serif for headings on the public site and login pages (the client app and coach dashboard keep Oswald). */
export const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});
