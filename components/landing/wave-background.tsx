// Abstract wave band under the landing hero. Static (PERATURAN-PROYEK.md § 11: no long animations),
// decorative only, and drawn from the theme tokens so it follows light and dark mode.
// No text sits on the waves: muted text on #f9f9f9 has too little contrast margin for a tint.
// The parent must be `relative`, with bottom padding a little above the band height (pb-40 for h-36),
// and tests/e2e/landing-wave.spec.ts checks that no text overlaps the band.

const FILLS = [
  {
    d: "M0 90 C 240 40 480 150 720 100 S 1200 30 1440 80 V 200 H 0 Z",
    className: "fill-primary/8 dark:fill-primary/14",
  },
  {
    d: "M0 120 C 260 80 520 180 780 130 S 1220 70 1440 120 V 200 H 0 Z",
    className: "fill-brand/6 dark:fill-brand/12",
  },
  {
    d: "M0 150 C 300 120 600 200 900 160 S 1280 120 1440 150 V 200 H 0 Z",
    className: "fill-primary/12 dark:fill-primary/18",
  },
];

const LINES = [
  "M0 60 C 300 10 560 130 820 70 S 1240 0 1440 50",
  "M0 40 C 320 4 600 110 860 50 S 1260 4 1440 30",
  "M0 75 C 280 40 540 150 800 95 S 1220 30 1440 70",
];

export function WaveBackground() {
  return (
    <div
      aria-hidden
      data-wave-background
      className="pointer-events-none absolute bottom-0 left-1/2 -z-10 h-36 w-dvw -translate-x-1/2 [mask-image:linear-gradient(to_bottom,black_55%,transparent)]"
    >
      <svg viewBox="0 0 1440 200" preserveAspectRatio="none" className="size-full">
        {FILLS.map((fill) => (
          <path key={fill.d} d={fill.d} className={fill.className} />
        ))}
        {LINES.map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className="stroke-primary/30 dark:stroke-primary/45"
          />
        ))}
      </svg>
    </div>
  );
}
