"use client";

// Horizontal stacked bar chart (R5): one row per region, segments in a fixed categorical order.
// Specs: PERATURAN-PROYEK.md § 8.1 and the dataviz mark specs: bars start at 0, 2 px surface gap
// between segments, 4 px rounded data end only, legend above (identity never by color alone),
// text in text colors, tooltip on hover AND keyboard focus, hit area = full row (>= 24 px).
// The selected region gets a row background and a bold label; it keeps its segment colors.
// Keyboard: one Tab stop for the chart, then arrow keys / Home / End move between rows.

import { Group } from "@visx/group";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { BarRounded } from "@visx/shape";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import type { Unit } from "@/etl/lib/types";
import { EMPTY_VALUE, EMPTY_VALUE_LABEL, formatValue } from "@/lib/format";
import { wrapWords } from "@/lib/text";

export type StackedSegment = {
  key: string;
  label: string;
  /** Fixed categorical slot (color follows the segment, never the rank). */
  color: "var(--viz-1)" | "var(--viz-2)" | "var(--viz-3)";
};

export type StackedDatum = {
  key: string;
  label: string;
  /** One value per segment, in segment order. A null value leaves the row empty. */
  values: readonly (number | null)[];
  /** Short text at the bar end, e.g. the food share. */
  endLabel: string;
  /** Extra lines for the tooltip and screen readers. */
  details?: readonly string[];
};

const ROW_HEIGHT = 28; // >= 24 px hit area, and room for a two-line label on narrow screens
const LABEL_LINE_HEIGHT = 13;
const MAX_LABEL_LINES = 2;
const BAR_THICKNESS = 14;
const BAR_RADIUS = 4;
const SEGMENT_GAP = 2;
const LABEL_FONT_SIZE = 12;
const LABEL_CHAR_WIDTH = 6.8; // average glyph width of IBM Plex Sans at 12 px
const LABEL_GAP = 12;
const MAX_LABEL_SHARE = 0.42;
const END_LABEL_SPACE = 64;
const END_LABEL_OFFSET = 6;
const FOCUS_RING_INSET = 1;
const DIMMED_OPACITY = 0.55;

type StackedBarChartProps = {
  data: readonly StackedDatum[];
  segments: readonly StackedSegment[];
  unit: Unit;
  decimals?: number;
  /** Fixed end of the value axis, e.g. 100 for shares. Default: the largest row total. */
  max?: number;
  title: string;
  description: string;
  /** Selected region: row background and bold label. */
  highlightKey?: string | null;
  /** Reference rows (e.g. Indonesia): bold label. */
  strongKeys?: readonly string[];
};

export function StackedBarChart({
  data,
  segments,
  unit,
  decimals = 0,
  max,
  title,
  description,
  highlightKey = null,
  strongKeys = [],
}: StackedBarChartProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } =
    useTooltip<StackedDatum>();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const rowRefs = useRef<(SVGGElement | null)[]>([]);

  const longestLabel = Math.max(0, ...data.map((datum) => datum.label.length));
  const labelWidth = Math.min(longestLabel * LABEL_CHAR_WIDTH + LABEL_GAP, width * MAX_LABEL_SHARE);
  // Labels that do not fit wrap to a second line instead of being clipped.
  const maxLabelChars = Math.max(1, Math.floor((labelWidth - LABEL_GAP) / LABEL_CHAR_WIDTH));
  const labelLines = data.map((datum) => wrapWords(datum.label, maxLabelChars, MAX_LABEL_LINES));
  const rowSize = ROW_HEIGHT;
  const height = data.length * rowSize;
  const plotWidth = Math.max(0, width - labelWidth - END_LABEL_SPACE);
  const complete = (datum: StackedDatum) => datum.values.every((value) => value !== null);
  const totals = data.filter(complete).map((datum) => datum.values.reduce<number>((sum, v) => sum + v!, 0));
  if (data.some((datum) => datum.values.some((value) => value !== null && value < 0))) {
    throw new Error("StackedBarChart supports values >= 0 only");
  }
  const x = scaleLinear<number>({ domain: [0, max ?? (Math.max(...totals, 0) || 1)], range: [0, plotWidth] });

  const format = (value: number | null) =>
    value === null ? EMPTY_VALUE_LABEL : formatValue(value, unit, { decimals });
  const describe = (datum: StackedDatum) =>
    [
      `${datum.label}: ${segments.map((segment, i) => `${segment.label} ${format(datum.values[i])}`).join(", ")}`,
      ...(datum.details ?? []),
    ].join(". ");

  function show(datum: StackedDatum, index: number) {
    showTooltip({ tooltipData: datum, tooltipLeft: labelWidth + plotWidth / 2, tooltipTop: index * rowSize });
  }

  function hide() {
    setFocusedKey(null);
    hideTooltip();
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
    const last = data.length - 1;
    const keys: Record<string, number> = {
      ArrowDown: Math.min(last, index + 1),
      ArrowUp: Math.max(0, index - 1),
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActiveIndex(next);
    rowRefs.current[next]?.focus();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden>
        {segments.map((segment) => (
          <span key={segment.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs" style={{ background: segment.color }} />
            {segment.label}
          </span>
        ))}
      </div>
      {/* Height is known before the width is measured, so the layout never jumps. */}
      <div ref={parentRef} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="group"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            data-chart-svg
          >
            <title id={titleId}>{title}</title>
            <desc id={descriptionId}>
              {`${description} Gunakan tombol panah untuk berpindah antar batang.`}
            </desc>
            {data.map((datum, index) => {
              const highlighted = datum.key === highlightKey;
              const strong = highlighted || strongKeys.includes(datum.key);
              const dimmed = tooltipOpen && tooltipData?.key !== datum.key;
              let start = 0;
              const parts = complete(datum)
                ? datum.values.map((value, i) => {
                    const left = x(start);
                    start += value!;
                    return { segment: segments[i], left, right: x(start), last: i === segments.length - 1 };
                  })
                : [];
              return (
                <Group
                  key={datum.key}
                  top={index * rowSize}
                  innerRef={(element) => {
                    rowRefs.current[index] = element;
                  }}
                  tabIndex={index === activeIndex ? 0 : -1}
                  role="img"
                  aria-label={describe(datum)}
                  className="cursor-default outline-none"
                  onPointerMove={() => show(datum, index)}
                  onPointerLeave={hide}
                  onFocus={() => {
                    setActiveIndex(index);
                    setFocusedKey(datum.key);
                    show(datum, index);
                  }}
                  onBlur={hide}
                  onKeyDown={(event) => onKeyDown(event, index)}
                >
                  {/* Hit area: the whole row; the selected row gets a background */}
                  <rect
                    width={width}
                    height={rowSize}
                    rx={BAR_RADIUS}
                    fill={highlighted ? "var(--muted)" : "transparent"}
                  />
                  {focusedKey === datum.key && (
                    <rect
                      x={FOCUS_RING_INSET}
                      y={FOCUS_RING_INSET}
                      width={width - FOCUS_RING_INSET * 2}
                      height={rowSize - FOCUS_RING_INSET * 2}
                      rx={BAR_RADIUS}
                      fill="none"
                      stroke="var(--ring)"
                      strokeWidth={2}
                    />
                  )}
                  <text
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize={LABEL_FONT_SIZE}
                    fontWeight={strong ? 600 : 400}
                    fill={strong ? "var(--foreground)" : "var(--muted-foreground)"}
                  >
                    {labelLines[index].map((line, lineIndex, lines) => (
                      <tspan
                        key={line}
                        x={labelWidth - LABEL_GAP}
                        y={rowSize / 2 + (lineIndex - (lines.length - 1) / 2) * LABEL_LINE_HEIGHT}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                  {/* One group, so the whole stack grows from the baseline together */}
                  <g className="draw-bar-x">
                    {parts.map(({ segment, left, right, last }) => {
                      // 2 px surface gap after every segment except the last
                      const segmentWidth = Math.max(0, right - left - (last ? 0 : SEGMENT_GAP));
                      if (segmentWidth <= 0) return null;
                      const common = {
                        x: labelWidth + left,
                        y: (rowSize - BAR_THICKNESS) / 2,
                        width: segmentWidth,
                        height: BAR_THICKNESS,
                        fill: segment.color,
                        opacity: dimmed ? DIMMED_OPACITY : 1,
                      };
                      return last ? (
                        <BarRounded key={segment.key} {...common} radius={BAR_RADIUS} right />
                      ) : (
                        <rect key={segment.key} {...common} />
                      );
                    })}
                  </g>
                  <text
                    x={labelWidth + (parts.at(-1)?.right ?? 0) + END_LABEL_OFFSET}
                    y={rowSize / 2}
                    dominantBaseline="central"
                    fontSize={LABEL_FONT_SIZE}
                    fontWeight={strong ? 600 : 500}
                    fill="var(--foreground)"
                    className="draw-fade-late"
                  >
                    {parts.length > 0 ? datum.endLabel : EMPTY_VALUE}
                  </text>
                </Group>
              );
            })}
            {/* Baseline at 0 */}
            <line
              x1={labelWidth}
              x2={labelWidth}
              y1={0}
              y2={height}
              stroke="var(--viz-axis)"
              strokeWidth={1}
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
            {segments.map((segment, i) => (
              <p key={segment.key} className="flex items-center gap-1.5">
                <span className="size-2 rounded-xs" style={{ background: segment.color }} aria-hidden />
                <span className="font-medium">{format(tooltipData.values[i])}</span>
                <span className="text-xs text-muted-foreground">{segment.label}</span>
              </p>
            ))}
            {tooltipData.details?.map((line) => (
              <p key={line} className="text-xs text-muted-foreground">
                {line}
              </p>
            ))}
          </TooltipWithBounds>
        )}
      </div>
    </div>
  );
}
