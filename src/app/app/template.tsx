import { SlideTransition } from "@/components/motion/page-transition";

export default function Template({ children }: { children: React.ReactNode }) {
  return <SlideTransition>{children}</SlideTransition>;
}
