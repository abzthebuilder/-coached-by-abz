"use client";
import { useEffect } from "react";
import { CLIENT_SECTIONS, COACH_SECTIONS, slideDirection, type Slide } from "@/lib/slide";

/** Tell the next page change which way to slide (read by html[data-slide] rules in globals.css). */
export function setSlide(dir: Slide) {
  document.documentElement.dataset.slide = dir;
}

/**
 * Works out the slide direction as you tap: links compare where you are with where they go; a button
 * inside [data-slide-back] (e.g. a delete that returns you to the list) slides back; any other button
 * forward. Code that sends you somewhere after a tap can override it with setSlide(). The phone's own
 * back gesture isn't animated: the phone does its own.
 */
export function SlideDirection({ area }: { area: "client" | "coach" }) {
  useEffect(() => {
    const sections = area === "coach" ? COACH_SECTIONS : CLIENT_SECTIONS;
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      const a = el?.closest<HTMLAnchorElement>("a[href]");
      if (a && a.origin === location.origin) setSlide(slideDirection(sections, location.pathname, a.pathname));
      else setSlide(el?.closest("[data-slide-back]") ? "back" : "forward");
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      delete document.documentElement.dataset.slide;
    };
  }, [area]);
  return null;
}
