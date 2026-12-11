"use client";

// Scatter plot (R1, R6, R11) and bubble chart (R9): one dot per province.
// Specs: PERATURAN-PROYEK.md § 8.1. Emphasis: the selected province is blue, the others gray;
// without a selection every dot uses the first categorical color. Dots are 10 px with a 2 px
// surface ring so overlapping dots stay apart. Only the selected dot gets a direct label.
// Pointer: the nearest dot within NEAREST_RADIUS shows the tooltip (rule 10, dense scatter).
// Keyboard: one Tab stop, arrow keys move between dots from left to right.
// Bubble mode (`size`): circle AREA is proportional to the value (radius from 0, sqrt scale), with a
// size legend; bigger bubbles are drawn first so small ones stay on top.
// Log mode (`scale: "log"` on an axis): for values that differ by orders of magnitude (R9).

import { localPoint } from "@visx/event";
import { useParentSize } from "@visx/responsive";
import { scaleLinear, scaleLog, scaleSqrt } from "@visx/scale";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { type MeasureUnit, formatMeasure, formatNumber } from "@/lib/format";

export type ScatterDatum = { key: string; label: string; x: number; y: number; size?: number };

export type ScatterAxis = {
  /** Short name for the axis title and the tooltip, e.g. "Rata-rata lama sekolah (tahun)". */
  label: string;
  unit: MeasureUnit;
  decimals: number;
  /** "log" needs values > 0. Default: linear. */
  scale?: "linear" | "log";
};

export type ScatterSize = { label: string; unit: MeasureUnit; decimals: number };

const HEIGHT = 340;
const MARGIN = { top: 28, right: 16, bottom: 44 };
const MIN_LEFT_MARGIN = 52;
const TICK_CHAR_WIDTH = 6.8; // average glyph width of IBM Plex Sans at 12 px
const TICK_GAP = 8;
const DOT_RADIUS = 5; // 10 px marker (rule 12: >= 8 px)
const HIGHLIGHT_RADIUS = 6;
const RING_WIDTH = 2;
const NEAREST_RADIUS = 32; // px; pointer further than this from every dot shows nothing
const DOMAIN_PADDING = 0.06; // share of the data range added on each side
const TICK_COUNT = 5;
const FONT_SIZE = 12;
const LABEL_OFFSET = 10;
const FOCUS_RADIUS = 10;
const DIMMED_OPACITY = 0.45;
const MAX_BUBBLE_RADIUS = 16;
const MIN_MAX_BUBBLE_RADIUS = 8; // largest bubble on narrow screens
const PLOT_WIDTH_PER_BUBBLE_PX = 30; // the largest radius is about 1/30 of the plot width
const MIN_BUBBLE_RADIUS = 4; // 8 px marker floor (rule 12)
const BUBBLE_OPACITY = 0.8;
const LOG_PADDING = 1.25; // factor added below the minimum and above the maximum
const LOG_STEPS = [1, 2, 5] as const;
const MAX_LOG_TICKS = 7;

type ScatterPlotProps = {
  data: readonly ScatterDatum[];
  x: ScatterAxis;
  y: ScatterAxis;
  title: string;
  description: string;
  highlightKey?: string | null;
  /** Draws a reference line at y = 0 when 0 is inside the range (e.g. change in poverty). */
  zeroLine?: boolean;
  /** Bubble mode: circle area follows `datum.size`. */
  size?: ScatterSize;
};

/** 1-2-5 ticks per power of ten inside the domain; only powers of ten when that gives too many. */

/** Dots appear from left to right over 300 ms (globals.css: .draw-dot). */
function drawDelay(left: number, width: number): CSSProperties {
  const share = width > 0 ? Math.min(1, Math.max(0, left / width)) : 0;
  return { "--draw-delay": `${Math.round(share * 300)}ms` } as CSSProperties;
}

export function logTicks([min, max]: readonly [number, number]): number[] {
  const ticks: number[] = [];
  for (let exponent = Math.floor(Math.log10(min)); exponent <= Math.ceil(Math.log10(max)); exponent++) {
    for (const step of LOG_STEPS) {
      const value = step * 10 ** exponent;
      if (value >= min && value <= max) ticks.push(value);
    }
  }
  return ticks.length > MAX_LOG_TICKS ? ticks.filter((value) => Number.isInteger(Math.log10(value))) : ticks;
}

function axisScale(values: readonly number[], axis: ScatterAxis, range: [number, number]) {
  if (axis.scale === "log") {
    const domain: [number, number] = [Math.min(...values) / LOG_PADDING, Math.max(...values) * LOG_PADDING];
    const scale = scaleLog<number>({ domain, range });
    return { scale, ticks: logTicks(domain) };
  }
  const scale = scaleLinear<number>({ domain: paddedDomain(values), range, nice: true });
  return { scale, ticks: scale.ticks(TICK_COUNT) };
}

function paddedDomain(values: readonly number[]): [number, number] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min || Math.abs(max) || 1) * DOMAIN_PADDING;
  // Padding never pushes an all-positive measure below 0 (no "-5%" tick for a rate).
  return [min >= 0 ? Math.max(0, min - pad) : min - pad, max + pad];
}

export function ScatterPlot({
  data,
  x: xAxis,
  y: yAxis,
  title,
  description,
  highlightKey = null,
  zeroLine = false,
  size,
}: ScatterPlotProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } =
    useTooltip<ScatterDatum>();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const dotRefs = useRef<(SVGGElement | null)[]>([]);

  // Keyboard order: left to right, then bottom to top.
  const points = useMemo(() => [...data].sort((a, b) => a.x - b.x || a.y - b.y), [data]);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const { scale: y, ticks: yTicks } = axisScale(
    points.map((point) => point.y),
    yAxis,
    [MARGIN.top + plotHeight, MARGIN.top],
  );
  // Tick labels stay short: no "poin" suffix (the axis title carries the unit).
  const tick = (value: number, axis: ScatterAxis) => {
    const decimals = Number.isInteger(value) ? 0 : 1;
    return axis.unit === "percentage_point"
      ? formatNumber(value, decimals)
      : formatMeasure(value, axis.unit, { decimals, compact: true });
  };
  // Left margin fits the longest y label (e.g. "Rp2.000 T"), so labels are never clipped.
  const left = Math.max(
    MIN_LEFT_MARGIN,
    Math.ceil(Math.max(0, ...yTicks.map((value) => tick(value, yAxis).length)) * TICK_CHAR_WIDTH) +
      TICK_GAP +
      4,
  );
  const plotWidth = Math.max(0, width - left - MARGIN.right);
  const { scale: x, ticks: xTicks } = axisScale(
    points.map((point) => point.x),
    xAxis,
    [left, left + plotWidth],
  );
  const sizes = points.map((point) => point.size).filter((value): value is number => value !== undefined);
  const maxSize = Math.max(0, ...sizes);
  // Narrow plots get smaller bubbles, so 38 provinces do not cover each other.
  const maxRadius = Math.min(
    MAX_BUBBLE_RADIUS,
    Math.max(MIN_MAX_BUBBLE_RADIUS, plotWidth / PLOT_WIDTH_PER_BUBBLE_PX),
  );
  const radiusScale = scaleSqrt<number>({ domain: [0, maxSize || 1], range: [0, maxRadius] });
  const radiusOf = (point: ScatterDatum, highlighted: boolean) =>
    size && point.size !== undefined
      ? Math.max(MIN_BUBBLE_RADIUS, radiusScale(point.size))
      : highlighted
        ? HIGHLIGHT_RADIUS
        : DOT_RADIUS;
  const [yMin, yMax] = y.domain();
  const showZero = zeroLine && yMin < 0 && yMax > 0;

  const emphasis = highlightKey !== null && points.some((point) => point.key === highlightKey);
  const highlighted = emphasis ? points.find((point) => point.key === highlightKey) : undefined;
  // The highlighted dot is drawn last so it sits on top.
  // Bubbles: biggest first, so small bubbles stay visible on top.
  const bySize = size ? [...points].sort((a, b) => (b.size ?? 0) - (a.size ?? 0)) : points;
  const drawOrder = emphasis
    ? [...bySize.filter((point) => point.key !== highlightKey), highlighted!]
    : bySize;
  const formatSize = (value: number | undefined) =>
    size && value !== undefined ? formatMeasure(value, size.unit, { decimals: size.decimals }) : "";

  const formatX = (value: number) => formatMeasure(value, xAxis.unit, { decimals: xAxis.decimals });
  const formatY = (value: number) => formatMeasure(value, yAxis.unit, { decimals: yAxis.decimals });

  function dotColor(key: string): string {
    if (!emphasis) return "var(--viz-1)";
    return key === highlightKey ? "var(--viz-accent)" : "var(--viz-muted)";
  }

  function show(point: ScatterDatum) {
    showTooltip({ tooltipData: point, tooltipLeft: x(point.x), tooltipTop: y(point.y) });
  }

  function hide() {
    setFocusedKey(null);
    hideTooltip();
  }

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    const position = localPoint(event);
    if (!position) return;
    let nearest: ScatterDatum | null = null;
    let best = NEAREST_RADIUS ** 2;
    for (const point of points) {
      const distance = (x(point.x) - position.x) ** 2 + (y(point.y) - position.y) ** 2;
      if (distance <= best) {
        best = distance;
        nearest = point;
      }
    }
    if (nearest) show(nearest);
    else hideTooltip();
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
    const last = points.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: Math.min(last, index + 1),
      ArrowDown: Math.min(last, index + 1),
      ArrowLeft: Math.max(0, index - 1),
      ArrowUp: Math.max(0, index - 1),
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActiveIndex(next);
    dotRefs.current[next]?.focus();
  }

  const legendSizes = sizes.length > 0 ? [Math.min(...sizes), maxSize] : [];

  return (
    <div className="flex w-full flex-col gap-2">
      {size && legendSizes.length > 0 && (
        // Size legend: smallest and largest bubble, so area is never read from color alone
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
          aria-hidden
        >
          <span>Ukuran lingkaran: {size.label}</span>
          {legendSizes.map((value) => {
            const radius = Math.max(MIN_BUBBLE_RADIUS, radiusScale(value));
            return (
              <span key={value} className="flex items-center gap-1.5">
                <svg width={radius * 2 + 2} height={radius * 2 + 2}>
                  <circle
                    cx={radius + 1}
                    cy={radius + 1}
                    r={radius}
                    fill="none"
                    stroke="var(--muted-foreground)"
                    strokeWidth={1}
                  />
                </svg>
                {formatSize(value)}
              </span>
            );
          })}
        </div>
      )}
      <div ref={parentRef} className="relative w-full" style={{ height: HEIGHT }}>
        {width > 0 && points.length > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="group"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            data-chart-svg
          >
            <title id={titleId}>{title}</title>
            <desc id={descriptionId}>
              {`${description} Gunakan tombol panah untuk berpindah antar titik, dari kiri ke kanan.`}
            </desc>

            {/* Gridlines and axis labels: thin, solid, recessive */}
            <g aria-hidden>
              {yTicks.map((value) => (
                <g key={`y${value}`}>
                  <line
                    x1={left}
                    x2={left + plotWidth}
                    y1={y(value)}
                    y2={y(value)}
                    stroke="var(--viz-grid)"
                  />
                  <text
                    x={left - TICK_GAP}
                    y={y(value)}
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize={FONT_SIZE}
                    fill="var(--muted-foreground)"
                    className="tabular"
                  >
                    {tick(value, yAxis)}
                  </text>
                </g>
              ))}
              {xTicks.map((value) => (
                <g key={`x${value}`}>
                  <line
                    x1={x(value)}
                    x2={x(value)}
                    y1={MARGIN.top}
                    y2={MARGIN.top + plotHeight}
                    stroke="var(--viz-grid)"
                  />
                  <text
                    x={x(value)}
                    y={MARGIN.top + plotHeight + 16}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={FONT_SIZE}
                    fill="var(--muted-foreground)"
                    className="tabular"
                  >
                    {tick(value, xAxis)}
                  </text>
                </g>
              ))}
              {showZero && (
                <line
                  x1={left}
                  x2={left + plotWidth}
                  y1={y(0)}
                  y2={y(0)}
                  stroke="var(--viz-axis)"
                  strokeWidth={1.5}
                />
              )}
              <line
                x1={left}
                x2={left + plotWidth}
                y1={MARGIN.top + plotHeight}
                y2={MARGIN.top + plotHeight}
                stroke="var(--viz-axis)"
              />
              {/* Axis titles: y on top-left (horizontal, easier to read), x bottom-right */}
              <text x={left} y={12} fontSize={FONT_SIZE} fontWeight={500} fill="var(--foreground)">
                {`↑ ${yAxis.label}`}
              </text>
              <text
                x={left + plotWidth}
                y={HEIGHT - 6}
                textAnchor="end"
                fontSize={FONT_SIZE}
                fontWeight={500}
                fill="var(--foreground)"
              >
                {`${xAxis.label} →`}
              </text>
            </g>

            {/* Dots */}
            {drawOrder.map((point) => {
              const index = points.indexOf(point);
              const isHighlighted = emphasis && point.key === highlightKey;
              const dimmed = tooltipOpen && tooltipData?.key !== point.key && !isHighlighted;
              return (
                <g
                  key={point.key}
                  ref={(element) => {
                    dotRefs.current[index] = element;
                  }}
                  tabIndex={index === activeIndex ? 0 : -1}
                  role="img"
                  aria-label={
                    `${point.label}: ${xAxis.label} ${formatX(point.x)}, ${yAxis.label} ${formatY(point.y)}` +
                    (size ? `, ${size.label} ${formatSize(point.size)}` : "")
                  }
                  className="outline-none"
                  onFocus={() => {
                    setActiveIndex(index);
                    setFocusedKey(point.key);
                    show(point);
                  }}
                  onBlur={hide}
                  onKeyDown={(event) => onKeyDown(event, index)}
                >
                  {focusedKey === point.key && (
                    <circle
                      cx={x(point.x)}
                      cy={y(point.y)}
                      r={Math.max(FOCUS_RADIUS, radiusOf(point, isHighlighted) + 5)}
                      fill="none"
                      stroke="var(--ring)"
                      strokeWidth={2}
                    />
                  )}
                  <circle
                    cx={x(point.x)}
                    cy={y(point.y)}
                    r={radiusOf(point, isHighlighted)}
                    fill={dotColor(point.key)}
                    fillOpacity={size ? BUBBLE_OPACITY : 1}
                    stroke="var(--viz-surface)"
                    strokeWidth={RING_WIDTH}
                    opacity={dimmed ? DIMMED_OPACITY : 1}
                    className="draw-dot"
                    style={drawDelay(x(point.x), width)}
                  />
                </g>
              );
            })}

            {/* Direct label for the selected province only (rule 14) */}
            {highlighted && (
              <text
                x={
                  x(highlighted.x) +
                  (x(highlighted.x) > left + plotWidth * 0.7 ? -LABEL_OFFSET : LABEL_OFFSET)
                }
                y={y(highlighted.y) - LABEL_OFFSET}
                textAnchor={x(highlighted.x) > left + plotWidth * 0.7 ? "end" : "start"}
                fontSize={FONT_SIZE}
                fontWeight={600}
                fill="var(--foreground)"
                stroke="var(--viz-surface)"
                strokeWidth={3}
                paintOrder="stroke"
                aria-hidden
              >
                {highlighted.label}
              </text>
            )}

            {/* Pointer layer: nearest-dot detection over the whole plot */}
            <rect
              x={left}
              y={MARGIN.top}
              width={plotWidth}
              height={plotHeight}
              fill="transparent"
              onPointerMove={onPointerMove}
              onPointerLeave={hideTooltip}
              aria-hidden
            />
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
            <p className="font-semibold">{tooltipData.label}</p>
            <p className="text-xs text-muted-foreground">
              {xAxis.label}: <span className="font-medium text-foreground">{formatX(tooltipData.x)}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {yAxis.label}: <span className="font-medium text-foreground">{formatY(tooltipData.y)}</span>
            </p>
            {size && (
              <p className="text-xs text-muted-foreground">
                {size.label}:{" "}
                <span className="font-medium text-foreground">{formatSize(tooltipData.size)}</span>
              </p>
            )}
          </TooltipWithBounds>
        )}
      </div>
    </div>
  );
}
