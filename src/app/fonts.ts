import { Anton } from "next/font/google";

/** Bold headline font for the public site and login pages, the same as ABZ's Instagram.
 *  The client app and coach dashboard keep Oswald. */
export const headingFont = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-heading",
  display: "swap",
});
