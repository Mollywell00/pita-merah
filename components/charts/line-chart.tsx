"use client";

// Small line chart (R3): one series, one color. Two of them sit side by side with the same
// time axis instead of a dual-axis chart (PERATURAN-PROYEK.md § 8.1 rule 1).
// The line breaks at a missing period (null value, or a gap longer than the series' cadence);
// it is never drawn through a gap and never drops to 0. Line 2 px; markers 8 px on the active
// point, the latest point, and isolated points. Crosshair + tooltip on hover and keyboard focus.

import { localPoint } from "@visx/event";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import { type KeyboardEvent, type PointerEvent, useId, useMemo, useRef, useState } from "react";
import { type MeasureUnit, formatMeasure, formatPeriod } from "@/lib/format";
import { type LineDatum, type TimePoint as Point, lineSegments } from "@/lib/time-series";

export type { LineDatum };

const HEIGHT = 220;
const MARGIN = { top: 16, right: 16, bottom: 28, left: 44 };
const MARKER_RADIUS = 4; // 8 px
const LINE_WIDTH = 2;
const FONT_SIZE = 12;
const MIN_TICK_SPACING = 44; // px between year labels
const Y_TICKS = 4;
const DOMAIN_PADDING = 0.1;
const HIT_RADIUS = 12;

type LineChartProps = {
  data: readonly LineDatum[];
  /** Series name for the tooltip and screen readers, e.g. "Penduduk miskin". */
  seriesLabel: string;
  unit: MeasureUnit;
  decimals: number;
  title: string;
  description: string;
  /** Shared time range in years, e.g. [2015, 2027], so small multiples line up. */
  timeDomain: [number, number];
  /** Expected months between two releases. A longer gap breaks the line. */
  cadenceMonths: number;
  color: "var(--viz-1)" | "var(--viz-2)";
};

export function LineChart({
  data,
  seriesLabel,
  unit,
  decimals,
  title,
  description,
  timeDomain,
  cadenceMonths,
  color,
}: LineChartProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } = useTooltip<Point>();
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const pointRefs = useRef<(SVGCircleElement | null)[]>([]);

  const segments = useMemo(() => lineSegments(data, cadenceMonths), [data, cadenceMonths]);
  const points = segments.flat();
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

  const x = scaleLinear<number>({ domain: timeDomain, range: [MARGIN.left, MARGIN.left + plotWidth] });
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min || Math.abs(max) || 1) * DOMAIN_PADDING;
  const y = scaleLinear<number>({
    domain: [min - pad, max + pad],
    range: [MARGIN.top + plotHeight, MARGIN.top],
    nice: true,
  });
  const yTicks = y.ticks(Y_TICKS);
  const [firstYear, endYear] = [Math.ceil(timeDomain[0]), Math.floor(timeDomain[1])];
  const yearCount = Math.max(1, endYear - firstYear);
  const yearStep = Math.max(1, Math.ceil(yearCount / Math.max(1, Math.floor(plotWidth / MIN_TICK_SPACING))));
  const years = Array.from(
    { length: Math.floor(yearCount / yearStep) + 1 },
    (_, i) => firstYear + i * yearStep,
  );

  const format = (value: number) => formatMeasure(value, unit, { decimals });
  const active = activeIndex >= 0 ? points[activeIndex] : undefined;
  const latest = points.at(-1);
  const isolated = new Set(
    segments.filter((segment) => segment.length === 1).map((segment) => segment[0].period),
  );

  function show(index: number) {
    const point = points[index];
    setActiveIndex(index);
    showTooltip({ tooltipData: point, tooltipLeft: x(point.t), tooltipTop: y(point.value) });
  }

  function hide() {
    setActiveIndex(-1);
    hideTooltip();
  }

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    const position = localPoint(event);
    if (!position || points.length === 0) return;
    // Crosshair snaps to the nearest release in time.
    let nearest = 0;
    for (let index = 1; index < points.length; index++) {
      if (Math.abs(x(points[index].t) - position.x) < Math.abs(x(points[nearest].t) - position.x))
        nearest = index;
    }
    show(nearest);
  }

  function onKeyDown(event: KeyboardEvent<SVGCircleElement>, index: number) {
    const last = points.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: Math.min(last, index + 1),
      ArrowLeft: Math.max(0, index - 1),
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    pointRefs.current[next]?.focus();
  }

  // Tab stop: the active point, or the latest point when nothing is active.
  const tabIndexOf = (index: number) =>
    index === (activeIndex >= 0 ? activeIndex : points.length - 1) ? 0 : -1;

  return (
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
            {`${description} Gunakan tombol panah kiri dan kanan untuk berpindah antar periode.`}
          </desc>

          <g aria-hidden>
            {yTicks.map((value) => (
              <g key={`y${value}`}>
                <line
                  x1={MARGIN.left}
                  x2={MARGIN.left + plotWidth}
                  y1={y(value)}
                  y2={y(value)}
                  stroke="var(--viz-grid)"
                />
                <text
                  x={MARGIN.left - 8}
                  y={y(value)}
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={FONT_SIZE}
                  fill="var(--muted-foreground)"
                  className="tabular"
                >
                  {formatMeasure(value, unit, { decimals: Number.isInteger(value) ? 0 : 1 })}
                </text>
              </g>
            ))}
            <line
              x1={MARGIN.left}
              x2={MARGIN.left + plotWidth}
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

          {segments.map((segment) => (
            <LinePath
              key={segment[0].period}
              data={segment}
              x={(point) => x(point.t)}
              y={(point) => y(point.value)}
              stroke={color}
              strokeWidth={LINE_WIDTH}
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden
            />
          ))}

          {/* Focusable points. Visible marker only where it carries information. */}
          {points.map((point, index) => {
            const visible = index === activeIndex || point === latest || isolated.has(point.period);
            return (
              <circle
                key={point.period}
                ref={(element) => {
                  pointRefs.current[index] = element;
                }}
                cx={x(point.t)}
                cy={y(point.value)}
                r={visible ? MARKER_RADIUS : HIT_RADIUS}
                fill={visible ? color : "transparent"}
                stroke={visible ? "var(--viz-surface)" : "none"}
                strokeWidth={2}
                tabIndex={tabIndexOf(index)}
                role="img"
                aria-label={`${formatPeriod(point.period, "long")}: ${seriesLabel} ${format(point.value)}`}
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
            );
          })}
          {focused && active && (
            <circle
              cx={x(active.t)}
              cy={y(active.value)}
              r={MARKER_RADIUS + 5}
              fill="none"
              stroke="var(--ring)"
              strokeWidth={2}
              aria-hidden
            />
          )}

          {/* Direct label: the latest value only */}
          {latest && !active && (
            <text
              x={x(latest.t)}
              y={y(latest.value) - 10}
              textAnchor="end"
              fontSize={FONT_SIZE}
              fontWeight={600}
              fill="var(--foreground)"
              stroke="var(--viz-surface)"
              strokeWidth={3}
              paintOrder="stroke"
              aria-hidden
            >
              {format(latest.value)}
            </text>
          )}

          <rect
            x={MARGIN.left}
            y={MARGIN.top}
            width={plotWidth}
            height={plotHeight}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerLeave={hide}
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
          <p className="font-semibold">{format(tooltipData.value)}</p>
          <p className="text-xs text-muted-foreground">
            {seriesLabel}, {formatPeriod(tooltipData.period, "long")}
          </p>
        </TooltipWithBounds>
      )}
    </div>
  );
}
