"use client";

import { useEffect, useRef } from "react";

const CARD_SELECTOR = ".spotlight-card";

/**
 * Cursor spotlight: a soft light follows the mouse over the page background, and a slightly
 * larger light follows it inside the card under the cursor (.spotlight-card).
 * This component only writes the cursor position to CSS variables; globals.css draws the light,
 * and only for a mouse (hover: hover, pointer: fine) without prefers-reduced-motion.
 */
export function CursorSpotlight() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let x = 0;
    let y = 0;
    let target: Element | null = null;

    // One write per animation frame, however often the pointer moves.
    const paint = () => {
      frame = 0;
      const el = layer.current;
      if (!el) return;
      el.style.setProperty("--spot-x", `${x}px`);
      el.style.setProperty("--spot-y", `${y}px`);
      el.dataset.active = "";
      // If cards are ever nested, every hovered card follows the cursor, not only the innermost.
      let card = target?.closest<HTMLElement>(CARD_SELECTOR);
      while (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--card-x", `${x - rect.left}px`);
        card.style.setProperty("--card-y", `${y - rect.top}px`);
        card = card.parentElement?.closest<HTMLElement>(CARD_SELECTOR);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || reducedMotion.matches) return;
      x = event.clientX;
      y = event.clientY;
      target = event.target instanceof Element ? event.target : null;
      schedule();
    };
    // Scrolling moves the cards under a still cursor.
    const onScroll = () => {
      if (!layer.current?.hasAttribute("data-active")) return;
      target = document.elementFromPoint(x, y);
      schedule();
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      layer.current?.removeAttribute("data-active");
    };

    const root = document.documentElement;
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("blur", onLeave);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("blur", onLeave);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <div ref={layer} aria-hidden className="cursor-spotlight" />;
}
