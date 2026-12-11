"use client";

// Province strip (Tahap 3): one dot per province on one value axis, the chosen province(s) highlighted,
// a line for Indonesia. Answers "where does this province sit among the 38?".
// Specs: PERATURAN-PROYEK.md § 8.1 — emphasis (highlight blue/orange, others gray), markers >= 8 px,
// tooltip on hover AND keyboard focus, hit area = the whole strip (nearest dot), table twin in the card.
// A dot strip, not bars: values can be negative (R11) and the axis does not need to start at 0.
// Keyboard: one Tab stop, then arrow keys / Home / End move from the lowest to the highest value.

import { localPoint } from "@visx/event";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import { type KeyboardEvent, type PointerEvent, useId, useRef, useState } from "react";
import { type MeasureUnit, formatMeasure } from "@/lib/format";

export type StripPoint = { key: string; label: string; value: number };
export type StripHighlight = { key: string; color: "var(--viz-accent)" | "var(--viz-1)" | "var(--viz-2)" };

const HEIGHT = 64;
const MARGIN_X = 10;
const AXIS_Y = 30;
const DOT_RADIUS = 4; // 8 px marker
const HIGHLIGHT_RADIUS = 6;
const RING_WIDTH = 2; // surface ring around highlighted dots
const FOCUS_RADIUS = 10;
const NATIONAL_TOP = 14;
const NATIONAL_BOTTOM = 44;
const LABEL_FONT_SIZE = 11;
const MUTED_OPACITY = 0.55;
const DOMAIN_PAD = 0.04; // share of the range added on both sides

type ProvinceStripProps = {
  data: readonly StripPoint[];
  national: number | null;
  highlights: readonly StripHighlight[];
  unit: MeasureUnit;
  decimals?: number;
  /** Accessible name of the chart. */
  title: string;
  /** Accessible description: what is plotted, unit, period. */
  description: string;
};

export function ProvinceStrip({
  data,
  national,
  highlights,
  unit,
  decimals = 0,
  title,
  description,
}: ProvinceStripProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } =
    useTooltip<StripPoint>();
  const highlightKeys = highlights.map((item) => item.key);
  // Lowest to highest, so the arrow keys follow the axis.
  const sorted = [...data].sort((a, b) => a.value - b.value);
  const firstHighlight = sorted.findIndex((point) => highlightKeys.includes(point.key));
  const [activeIndex, setActiveIndex] = useState(Math.max(0, firstHighlight));
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);

  const values = [...data.map((point) => point.value), ...(national === null ? [] : [national])];
  const [min, max] = values.length > 0 ? [Math.min(...values), Math.max(...values)] : [0, 1];
  const pad = (max - min || Math.abs(max) || 1) * DOMAIN_PAD;
  const x = scaleLinear<number>({
    domain: [min - pad, max + pad],
    range: [MARGIN_X, Math.max(MARGIN_X + 1, width - MARGIN_X)],
  });

  const format = (value: number) => formatMeasure(value, unit, { decimals });
  const formatShort = (value: number) => formatMeasure(value, unit, { decimals, compact: true });
  // Rank 1 = highest value; ties keep the input (code) order.
  const ranked = [...data].sort((a, b) => b.value - a.value);
  const rankOf = (key: string) => ranked.findIndex((point) => point.key === key) + 1;
  const colorOf = (key: string) => highlights.find((item) => item.key === key)?.color;

  function show(point: StripPoint) {
    showTooltip({ tooltipData: point, tooltipLeft: x(point.value), tooltipTop: AXIS_Y });
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const position = localPoint(event);
    if (!position || sorted.length === 0) return;
    const nearest = sorted.reduce((best, point) =>
      Math.abs(x(point.value) - position.x) < Math.abs(x(best.value) - position.x) ? point : best,
    );
    show(nearest);
  }

  function onKeyDown(event: KeyboardEvent<SVGCircleElement>, index: number) {
    const last = sorted.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowUp"
        ? Math.min(last, index + 1)
        : event.key === "ArrowLeft" || event.key === "ArrowDown"
          ? Math.max(0, index - 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setActiveIndex(next);
    dotRefs.current[next]?.focus();
  }

  const nationalX = national === null ? null : x(national);
  const zeroX = min < 0 && max > 0 ? x(0) : null;
  // Highlighted dots are drawn last, so they sit on top of the gray ones.
  const drawOrder = sorted
    .map((point, index) => ({ point, index }))
    .sort(
      (a, b) => Number(highlightKeys.includes(a.point.key)) - Number(highlightKeys.includes(b.point.key)),
    );

  return (
    <div ref={parentRef} className="relative w-full" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="group"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          data-province-strip
          onPointerMove={onPointerMove}
          onPointerLeave={() => focusedKey === null && hideTooltip()}
        >
          <title id={titleId}>{title}</title>
          <desc id={descriptionId}>
            {`${description} Gunakan tombol panah untuk berpindah dari nilai terendah ke tertinggi.`}
          </desc>
          {/* Hit area: the whole strip; the nearest dot answers. */}
          <rect width={width} height={HEIGHT} fill="transparent" />
          <line x1={MARGIN_X} x2={width - MARGIN_X} y1={AXIS_Y} y2={AXIS_Y} stroke="var(--viz-grid)" />
          {zeroX !== null && (
            <line x1={zeroX} x2={zeroX} y1={AXIS_Y - 8} y2={AXIS_Y + 8} stroke="var(--viz-axis)" />
          )}
          {nationalX !== null && (
            <g aria-hidden>
              <line
                x1={nationalX}
                x2={nationalX}
                y1={NATIONAL_TOP}
                y2={NATIONAL_BOTTOM}
                stroke="var(--foreground)"
                strokeWidth={1.5}
              />
              <text
                x={nationalX}
                y={NATIONAL_TOP - 4}
                textAnchor={nationalX < width * 0.15 ? "start" : nationalX > width * 0.85 ? "end" : "middle"}
                fontSize={LABEL_FONT_SIZE}
                fill="var(--muted-foreground)"
              >
                Indonesia
              </text>
            </g>
          )}
          {/* One fade for all dots: a profile page shows many strips, and an animation per dot
              (hundreds of SVG circles) would block the main thread (globals.css: .draw-fade). */}
          <g className="draw-fade">
            {drawOrder.map(({ point, index }) => {
              const color = colorOf(point.key);
              const cx = x(point.value);
              return (
                <g key={point.key}>
                  {/* Ring on the dot the tooltip describes: focus ring color for the keyboard, text color for the pointer */}
                  {tooltipOpen && tooltipData?.key === point.key && (
                    <circle
                      cx={cx}
                      cy={AXIS_Y}
                      r={FOCUS_RADIUS}
                      fill="none"
                      stroke={focusedKey === point.key ? "var(--ring)" : "var(--foreground)"}
                      strokeWidth={focusedKey === point.key ? 2 : 1.5}
                      data-strip-active
                    />
                  )}
                  <circle
                    ref={(element) => {
                      dotRefs.current[index] = element;
                    }}
                    cx={cx}
                    cy={AXIS_Y}
                    r={color ? HIGHLIGHT_RADIUS : DOT_RADIUS}
                    fill={color ?? "var(--viz-muted)"}
                    fillOpacity={color ? 1 : MUTED_OPACITY}
                    stroke={color ? "var(--viz-surface)" : "none"}
                    strokeWidth={RING_WIDTH}
                    tabIndex={index === activeIndex ? 0 : -1}
                    role="img"
                    aria-label={`${point.label}: ${format(point.value)}, peringkat ${rankOf(point.key)} dari ${data.length}`}
                    data-strip-key={point.key}
                    className="outline-none"
                    onFocus={() => {
                      setActiveIndex(index);
                      setFocusedKey(point.key);
                      show(point);
                    }}
                    onBlur={() => {
                      setFocusedKey(null);
                      hideTooltip();
                    }}
                    onKeyDown={(event) => onKeyDown(event, index)}
                  />
                </g>
              );
            })}
          </g>
          {/* Axis ends: lowest and highest province value */}
          {sorted.length > 0 && (
            <g aria-hidden fontSize={LABEL_FONT_SIZE} fill="var(--muted-foreground)" className="tabular">
              <text x={MARGIN_X} y={HEIGHT - 4}>
                {formatShort(sorted[0].value)}
              </text>
              <text x={width - MARGIN_X} y={HEIGHT - 4} textAnchor="end">
                {formatShort(sorted.at(-1)!.value)}
              </text>
            </g>
          )}
        </svg>
      )}
      {tooltipOpen && tooltipData && (
        <TooltipWithBounds
          left={tooltipLeft}
          top={tooltipTop}
          unstyled
          applyPositionStyle
          className="pointer-events-none z-10 rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
        >
          <p className="font-semibold">{format(tooltipData.value)}</p>
          <p className="text-xs text-muted-foreground">{tooltipData.label}</p>
          <p className="text-xs text-muted-foreground">
            Peringkat {rankOf(tooltipData.key)} dari {data.length}
          </p>
        </TooltipWithBounds>
      )}
    </div>
  );
}
