"use client";

// Line chart with one or more series on ONE y-axis (same unit). Never a dual axis
// (PERATURAN-PROYEK.md § 8.1 rule 1): measures of different scale use small multiples (R3) or an
// index (R7). Two series (R4, R7) get a legend and a direct label at the latest point.
// A line breaks at a missing period (null value, or a gap longer than the series' cadence);
// it is never drawn through a gap and never drops to 0. Line 2 px; markers 8 px on the active
// period, the latest point, and isolated points. Crosshair + tooltip with every series on hover
// and on keyboard focus.

import { localPoint } from "@visx/event";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import { type KeyboardEvent, type PointerEvent, useId, useMemo, useRef, useState } from "react";
import { type MeasureUnit, formatMeasure, formatPeriod } from "@/lib/format";
import { type LineDatum, type TimePoint, lineSegments, periodToTime } from "@/lib/time-series";

export type { LineDatum };

export type LineSeries = {
  key: string;
  /** Series name for the legend, the tooltip, and screen readers, e.g. "Upah riil". */
  label: string;
  /** Fixed categorical slot: the first series is always viz-1 (color follows the entity). */
  color: "var(--viz-1)" | "var(--viz-2)";
  data: readonly LineDatum[];
};

const HEIGHT = 220;
const MARGIN = { top: 16, right: 16, bottom: 28 };
const MIN_LEFT_MARGIN = 36;
const TICK_CHAR_WIDTH = 6.8; // average glyph width of IBM Plex Sans at 12 px
const TICK_GAP = 8;
const MARKER_RADIUS = 4; // 8 px
const LINE_WIDTH = 2;
const FONT_SIZE = 12;
const MIN_TICK_SPACING = 44; // px between year labels
const Y_TICKS = 4;
const DOMAIN_PADDING = 0.1;
const LABEL_OFFSET_ABOVE = 10;
const LABEL_OFFSET_BELOW = 18;
const LABEL_MIN_GAP = 16; // px between two direct labels before the lower one moves below its point

type Slot = { period: string; t: number; points: (TimePoint | undefined)[] };

type LineChartProps = {
  series: readonly LineSeries[];
  unit: MeasureUnit;
  decimals: number;
  title: string;
  description: string;
  /** Shared time range in years, e.g. [2015, 2027], so small multiples line up. */
  timeDomain: [number, number];
  /** Expected months between two releases. A longer gap breaks the line. */
  cadenceMonths: number;
};

export function LineChart({
  series,
  unit,
  decimals,
  title,
  description,
  timeDomain,
  cadenceMonths,
}: LineChartProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } = useTooltip<Slot>();
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const slotRefs = useRef<(SVGRectElement | null)[]>([]);

  const segments = useMemo(
    () => series.map((item) => lineSegments(item.data, cadenceMonths)),
    [series, cadenceMonths],
  );
  // One slot per period with data in any series: the unit of hover and keyboard navigation.
  const slots = useMemo(() => {
    const byPeriod = new Map<string, Slot>();
    segments.forEach((list, seriesIndex) => {
      for (const point of list.flat()) {
        const slot = byPeriod.get(point.period) ?? {
          period: point.period,
          t: periodToTime(point.period),
          points: series.map(() => undefined),
        };
        slot.points[seriesIndex] = point;
        byPeriod.set(point.period, slot);
      }
    });
    return [...byPeriod.values()].sort((a, b) => a.t - b.t);
  }, [segments, series]);

  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const values = segments.flatMap((list) => list.flat().map((point) => point.value));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min || Math.abs(max) || 1) * DOMAIN_PADDING;
  const y = scaleLinear<number>({
    domain: [min - pad, max + pad],
    range: [MARGIN.top + plotHeight, MARGIN.top],
    nice: true,
  });
  const yTicks = y.ticks(Y_TICKS);
  const tickText = (value: number) =>
    formatMeasure(value, unit, { decimals: Number.isInteger(value) ? 0 : 1, compact: true });
  // Left margin fits the longest y label (e.g. "Rp3,2 jt"), so labels are never clipped.
  const left = Math.max(
    MIN_LEFT_MARGIN,
    Math.ceil(Math.max(0, ...yTicks.map((value) => tickText(value).length)) * TICK_CHAR_WIDTH) + TICK_GAP + 4,
  );
  const plotWidth = Math.max(0, width - left - MARGIN.right);
  const x = scaleLinear<number>({ domain: timeDomain, range: [left, left + plotWidth] });
  const [firstYear, endYear] = [Math.ceil(timeDomain[0]), Math.floor(timeDomain[1])];
  const yearCount = Math.max(1, endYear - firstYear);
  const yearStep = Math.max(1, Math.ceil(yearCount / Math.max(1, Math.floor(plotWidth / MIN_TICK_SPACING))));
  const years = Array.from(
    { length: Math.floor(yearCount / yearStep) + 1 },
    (_, i) => firstYear + i * yearStep,
  );

  const format = (value: number) => formatMeasure(value, unit, { decimals });
  const active = activeIndex >= 0 ? slots[activeIndex] : undefined;
  const latest = segments.map((list) => list.flat().at(-1));
  const isolated = segments.map(
    (list) => new Set(list.filter((segment) => segment.length === 1).map((segment) => segment[0].period)),
  );

  // Direct labels at the latest point; when two labels would touch, the lower one moves below.
  const labelOrder = latest
    .map((point, index) => ({ point, index }))
    .filter((item): item is { point: TimePoint; index: number } => item.point !== undefined)
    .sort((a, b) => b.point.value - a.point.value);
  const labelY = new Map<number, number>();
  let previousLabelY = -Infinity;
  for (const { point, index } of labelOrder) {
    const above = y(point.value) - LABEL_OFFSET_ABOVE;
    const placed = above - previousLabelY < LABEL_MIN_GAP ? y(point.value) + LABEL_OFFSET_BELOW : above;
    labelY.set(index, placed);
    previousLabelY = placed;
  }

  // Keyboard bands: from the midpoint to the previous slot to the midpoint to the next slot.
  const bandEdges = slots.map((slot, index) => {
    const start = index === 0 ? left : (x(slots[index - 1].t) + x(slot.t)) / 2;
    const end = index === slots.length - 1 ? left + plotWidth : (x(slot.t) + x(slots[index + 1].t)) / 2;
    return { left: start, width: Math.max(1, end - start) };
  });

  function show(index: number) {
    const slot = slots[index];
    const top = Math.min(...slot.points.filter((point) => point).map((point) => y(point!.value)));
    setActiveIndex(index);
    showTooltip({ tooltipData: slot, tooltipLeft: x(slot.t), tooltipTop: top });
  }

  function hide() {
    setActiveIndex(-1);
    hideTooltip();
  }

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    const position = localPoint(event);
    if (!position || slots.length === 0) return;
    // Crosshair snaps to the nearest period in time.
    let nearest = 0;
    for (let index = 1; index < slots.length; index++) {
      if (Math.abs(x(slots[index].t) - position.x) < Math.abs(x(slots[nearest].t) - position.x))
        nearest = index;
    }
    show(nearest);
  }

  function onKeyDown(event: KeyboardEvent<SVGRectElement>, index: number) {
    const last = slots.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: Math.min(last, index + 1),
      ArrowLeft: Math.max(0, index - 1),
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    slotRefs.current[next]?.focus();
  }

  const slotLabel = (slot: Slot) =>
    `${formatPeriod(slot.period, "long")}: ` +
    series
      .map((item, index) => {
        const point = slot.points[index];
        return point ? `${item.label} ${format(point.value)}` : null;
      })
      .filter(Boolean)
      .join(", ");

  // Tab stop: the active period, or the latest period when nothing is active.
  const tabIndexOf = (index: number) =>
    index === (activeIndex >= 0 ? activeIndex : slots.length - 1) ? 0 : -1;

  return (
    <div className="flex flex-col gap-2">
      {/* Legend for two or more series, so identity never depends on color alone */}
      {series.length > 1 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden>
          {series.map((item) => (
            <span key={item.key} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      )}
      <div ref={parentRef} className="relative w-full" style={{ height: HEIGHT }}>
        {width > 0 && slots.length > 0 && (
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
              {`${description} Gunakan tombol panah kiri dan kanan untuk berpindah antar periode.`}
            </desc>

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
                    {tickText(value)}
                  </text>
                </g>
              ))}
              <line
                x1={left}
                x2={left + plotWidth}
                y1={MARGIN.top + plotHeight}
                y2={MARGIN.top + plotHeight}
                stroke="var(--viz-axis)"
              />
              {years.map((year) => (
                <text
                  key={year}
                  x={x(year)}
                  y={MARGIN.top + plotHeight + 16}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={FONT_SIZE}
                  fill="var(--muted-foreground)"
                  className="tabular"
                >
                  {year}
                </text>
              ))}
              {active && (
                <line
                  x1={x(active.t)}
                  x2={x(active.t)}
                  y1={MARGIN.top}
                  y2={MARGIN.top + plotHeight}
                  stroke="var(--viz-axis)"
                />
              )}
            </g>

            {segments.map((list, seriesIndex) =>
              list.map((segment) => (
                <LinePath
                  key={`${series[seriesIndex].key}-${segment[0].period}`}
                  data={segment}
                  x={(point) => x(point.t)}
                  y={(point) => y(point.value)}
                  stroke={series[seriesIndex].color}
                  strokeWidth={LINE_WIDTH}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  pathLength={1}
                  className="draw-line"
                  aria-hidden
                />
              )),
            )}

            {/* Visible markers only where they carry information; 2 px surface ring */}
            <g aria-hidden>
              {segments.map((list, seriesIndex) =>
                list.flat().map((point) => {
                  const visible =
                    point.period === active?.period ||
                    point === latest[seriesIndex] ||
                    isolated[seriesIndex].has(point.period);
                  if (!visible) return null;
                  return (
                    <circle
                      key={`${series[seriesIndex].key}-${point.period}`}
                      cx={x(point.t)}
                      cy={y(point.value)}
                      r={MARKER_RADIUS}
                      fill={series[seriesIndex].color}
                      stroke="var(--viz-surface)"
                      strokeWidth={2}
                    />
                  );
                }),
              )}
              {focused &&
                active?.points.map(
                  (point, index) =>
                    point && (
                      <circle
                        key={`focus-${index}`}
                        cx={x(point.t)}
                        cy={y(point.value)}
                        r={MARKER_RADIUS + 5}
                        fill="none"
                        stroke="var(--ring)"
                        strokeWidth={2}
                      />
                    ),
                )}
            </g>

            {/* Direct labels: the latest value of each series only, compact (full value in the tooltip) */}
            {!active &&
              latest.map(
                (point, index) =>
                  point && (
                    <text
                      key={`label-${series[index].key}`}
                      x={x(point.t)}
                      y={labelY.get(index)}
                      textAnchor="end"
                      fontSize={FONT_SIZE}
                      fontWeight={600}
                      fill="var(--foreground)"
                      stroke="var(--viz-surface)"
                      strokeWidth={3}
                      paintOrder="stroke"
                      aria-hidden
                    >
                      {formatMeasure(point.value, unit, { decimals, compact: true })}
                    </text>
                  ),
              )}

            {/* Pointer layer: nearest period */}
            <rect
              x={left}
              y={MARGIN.top}
              width={plotWidth}
              height={plotHeight}
              fill="transparent"
              onPointerMove={onPointerMove}
              onPointerLeave={hide}
              aria-hidden
            />

            {/* Keyboard layer: one focusable band per period (roving tab stop) */}
            {slots.map((slot, index) => (
              <rect
                key={slot.period}
                ref={(element) => {
                  slotRefs.current[index] = element;
                }}
                x={bandEdges[index].left}
                y={MARGIN.top}
                width={bandEdges[index].width}
                height={plotHeight}
                fill="transparent"
                pointerEvents="none"
                tabIndex={tabIndexOf(index)}
                role="img"
                aria-label={slotLabel(slot)}
                className="outline-none"
                onFocus={() => {
                  setFocused(true);
                  show(index);
                }}
                onBlur={() => {
                  setFocused(false);
                  hide();
                }}
                onKeyDown={(event) => onKeyDown(event, index)}
              />
            ))}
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
            <p className="text-xs text-muted-foreground">{formatPeriod(tooltipData.period, "long")}</p>
            {series.map((item, index) => {
              const point = tooltipData.points[index];
              if (!point) return null;
              return (
                <p key={item.key} className="flex items-center gap-1.5">
                  {series.length > 1 && (
                    <span className="size-2 rounded-full" style={{ background: item.color }} aria-hidden />
                  )}
                  <span className="font-semibold">{format(point.value)}</span>
                  <span className="text-xs text-muted-foreground">{item.label}</span>
                </p>
              );
            })}
          </TooltipWithBounds>
        )}
      </div>
    </div>
  );
}
