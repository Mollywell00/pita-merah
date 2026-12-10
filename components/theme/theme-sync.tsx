"use client";

import { useLayoutEffect } from "react";
import { THEME_STORAGE_KEY } from "./theme-script";

/**
 * Applies the stored theme on mount, as a backup for ThemeScript. When Next.js renders a whole
 * document on the client (the error shell of notFound() at request time), the inline script in
 * <head> is inserted by React and never runs. Same rule as ThemeScript: stored choice, else the OS.
 * On a normal page the class is already right, so this changes nothing.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    let theme: string | null = null;
    try {
      theme = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // Storage can be blocked: fall back to the OS preference.
    }
    if (theme !== "light" && theme !== "dark") {
      theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, []);
  return null;
}
