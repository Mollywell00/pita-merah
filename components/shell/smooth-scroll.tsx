"use client";

import { useEffect } from "react";

/**
 * Turns on smooth scrolling for in-page links while the page that renders it is shown
 * (globals.css: html[data-smooth-scroll]). An effect, not a CSS :has() check, because Next.js
 * keeps a left page hidden in the DOM; React runs this cleanup when the page is hidden.
 */
export function SmoothScroll() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.smoothScroll = "";
    return () => {
      delete root.dataset.smoothScroll;
    };
  }, []);
  return null;
}
