"use client";

import { useEffect } from "react";

/** Page blocks: the children of each page wrapper, and of the landing page main. */
const BLOCKS = "#konten > * > *, [data-reveal-root] > *";
const CARD = ".spotlight-card";
const RISE_MS = 200;
const STAGGER_MS = 60;
/** At most 120 ms of delay, so a card is not seen empty for long. */
const MAX_STEP = 2;

/** Animation ids (tests read them). */
const REVEAL_HOLD_ID = "reveal-hold";
const REVEAL_RISE_ID = "reveal-rise";

/**
 * Reveal targets: every card, and every part of a block that holds no card (headings, text,
 * tables). A block with cards is split into its children until each part is one of the two.
 */
function collectTargets(): Element[] {
  const targets: Element[] = [];
  const visit = (element: Element) => {
    if (element.matches(CARD) || !element.querySelector(CARD)) {
      targets.push(element);
      return;
    }
    for (const child of element.children) visit(child);
  };
  document.querySelectorAll(BLOCKS).forEach(visit);
  return targets;
}

function holdsCard(node: Node) {
  return node instanceof Element && (node.matches(CARD) || node.querySelector(CARD) !== null);
}

/** The chart draw animations (globals.css .draw-*) and table rise (.reveal-mount) inside a block. */
function innerAnimations(element: Element) {
  return element.getAnimations({ subtree: true }).filter((animation) => {
    if (!(animation instanceof CSSAnimation)) return false;
    return animation.animationName.startsWith("draw-") || animation.animationName === "reveal-rise";
  });
}

/**
 * Scroll reveal: cards and page blocks rise in once, the first time they come into view. What is
 * on screen when a page arrives shows at once, so a reload or a navigation plays no reveal and the
 * largest contentful paint is not delayed. A block that is off screen when the page arrives is held
 * transparent and its chart animations wait at their start. It rises in (200 ms) as soon as its
 * first pixel comes into view, so the reader does not see an empty area, and its charts draw. Blocks that come
 * in together follow each other 60 ms apart (at most 120 ms). A block that has shown is no longer
 * watched, so scrolling away and back plays nothing again.
 * It uses the Web Animations API only and changes no attribute, so parts of the page that React has
 * not hydrated yet stay as the server sent them. Off with reduced motion and when printing.
 */
export function ScrollReveal() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || !("animate" in Element.prototype)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observed = new Set<Element>();
    /** Blocks that have shown: never held or revealed again. */
    const revealed = new WeakSet<Element>();
    const holds = new Map<Element, Animation>();

    const show = (element: Element) => {
      holds.get(element)?.cancel();
      holds.delete(element);
    };
    const hide = (element: Element) => {
      if (holds.has(element)) return;
      const hold = element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 0, fill: "forwards" });
      hold.id = REVEAL_HOLD_ID;
      holds.set(element, hold);
      for (const animation of innerAnimations(element)) {
        animation.pause();
        animation.currentTime = 0;
      }
    };
    const rise = (element: Element, step: number) => {
      show(element);
      // offset 0: a single keyframe without an offset is the END keyframe (Web Animations), which
      // fades the block out and then snaps it back (a blink). With offset 0 it goes from hidden to
      // the block's own style.
      const animation = element.animate([{ opacity: 0, translate: "0 8px", offset: 0 }], {
        duration: RISE_MS,
        delay: step * STAGGER_MS,
        easing: "ease-out",
        fill: "backwards",
      });
      animation.id = REVEAL_RISE_ID;
      // Charts that loaded while the block was off screen (the lazy map) start here too.
      for (const inner of innerAnimations(element)) {
        inner.currentTime = 0;
        inner.play();
      }
    };
    /** Stops watching a block that has shown. Its rise animation, if any, plays on. */
    const markRevealed = (element: Element) => {
      intersection.unobserve(element);
      observed.delete(element);
      revealed.add(element);
    };
    const showAll = () => {
      for (const element of [...holds.keys()]) {
        show(element);
        for (const animation of innerAnimations(element)) animation.finish();
      }
    };

    const intersection = new IntersectionObserver(
      (entries) => {
        if (reducedMotion.matches) return;
        const entering: { element: Element; top: number; left: number }[] = [];
        for (const entry of entries) {
          if (revealed.has(entry.target)) continue;
          if (!entry.isIntersecting) {
            hide(entry.target);
            continue;
          }
          // Only a block that was off screen plays the reveal. A block in view when it arrives stays as it is.
          if (!holds.has(entry.target)) {
            markRevealed(entry.target);
            continue;
          }
          const { top, left } = entry.boundingClientRect;
          entering.push({ element: entry.target, top, left });
        }
        entering.sort((a, b) => a.top - b.top || a.left - b.left);
        entering.forEach(({ element }, index) => {
          rise(element, Math.min(index, MAX_STEP));
          markRevealed(element);
        });
      },
      // One threshold (0): a block rises as soon as it comes into view, with no wait.
      { threshold: 0 },
    );

    const release = (element: Element) => {
      intersection.unobserve(element);
      observed.delete(element);
      show(element);
    };

    const scan = () => {
      const targets = new Set(collectTargets());
      for (const element of observed) {
        // Gone from the page, or no longer a target (a block that now holds cards).
        if (!element.isConnected || !targets.has(element)) release(element);
      }
      for (const element of targets) {
        if (observed.has(element) || revealed.has(element)) continue;
        observed.add(element);
        intersection.observe(element);
      }
    };

    let frame = 0;
    const scheduleScan = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          scan();
        });
      }
    };
    const insideTarget = (node: Node) => {
      for (let current: Node | null = node; current; current = current.parentNode) {
        if (observed.has(current as Element) || revealed.has(current as Element)) return true;
      }
      return false;
    };

    // New page content (a navigation, streamed content, a filter change) adds new targets. Changes
    // inside a target (a tooltip, a chart redraw) are skipped, unless they bring a card.
    const mutation = new MutationObserver((records) => {
      for (const record of records) {
        if (record.addedNodes.length === 0 && record.removedNodes.length === 0) continue;
        if (insideTarget(record.target) && ![...record.addedNodes].some(holdsCard)) continue;
        scheduleScan();
        return;
      }
    });

    const onMotionChange = () => {
      if (reducedMotion.matches) showAll();
    };

    scan();
    mutation.observe(document.body, { childList: true, subtree: true });
    reducedMotion.addEventListener("change", onMotionChange);
    window.addEventListener("beforeprint", showAll);
    return () => {
      cancelAnimationFrame(frame);
      mutation.disconnect();
      intersection.disconnect();
      reducedMotion.removeEventListener("change", onMotionChange);
      window.removeEventListener("beforeprint", showAll);
      for (const element of [...observed]) release(element);
    };
  }, []);

  return null;
}
