// Opening a check-in, a workout or the food search slides too (the /app template only changes between sections).
import { SlideTransition } from "@/components/motion/page-transition";

export default function Template({ children }: { children: React.ReactNode }) {
  return <SlideTransition>{children}</SlideTransition>;
}
