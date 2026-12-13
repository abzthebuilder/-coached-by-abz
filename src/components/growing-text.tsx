"use client";
import { useEffect, useLayoutEffect, useRef, type ComponentProps } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A one-line text box that grows taller to show everything typed, so long exercise names aren't cut off.
 * Enter doesn't add a new line (it's still a single value), and pasted line breaks become spaces.
 */
export function GrowingText({ onChange, onKeyDown, className, ...props }: ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el || !el.offsetWidth) return; // hidden (e.g. inside a closed <details>): measured when it opens
    el.style.height = "auto";
    const border = el.offsetHeight - el.clientHeight;
    el.style.height = `${el.scrollHeight + border}px`;
  };
  useIsoLayoutEffect(fit, [props.value]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.offsetWidth;
    // Re-fit when the width changes (phone rotated, <details> opened). Height changes are ignored, so no loop.
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth !== width) {
        width = el.offsetWidth;
        fit();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <textarea
      ref={ref}
      rows={1}
      className={`${className ?? ""} resize-none overflow-hidden`}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
        onKeyDown?.(e);
      }}
      onChange={(e) => {
        if (/[\r\n]/.test(e.target.value)) e.target.value = e.target.value.replace(/[\r\n]+/g, " ");
        onChange?.(e);
        fit(); // also covers uncontrolled use (defaultValue)
      }}
      {...props}
    />
  );
}
