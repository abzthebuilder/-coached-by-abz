"use client";
import { useEffect } from "react";
import { CLIENT_SECTIONS, slideDirection, type Slide } from "@/lib/slide";

/** Tell the next page change which way to slide (read by html[data-slide] rules in globals.css). */
export function setSlide(dir: Slide) {
  document.documentElement.dataset.slide = dir;
}

/**
 * Works out the slide direction as you tap: links compare where you are with where they go; anything
 * else (a button that moves you on) slides forward. Code that sends you somewhere after a tap can
 * override it with setSlide(). The phone's own back gesture isn't animated: the phone does its own.
 */
export function SlideDirection() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (a && a.origin === location.origin) setSlide(slideDirection(CLIENT_SECTIONS, location.pathname, a.pathname));
      else setSlide("forward");
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      delete document.documentElement.dataset.slide;
    };
  }, []);
  return null;
}
