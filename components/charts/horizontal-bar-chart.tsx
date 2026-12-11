"use client";

// Horizontal bar chart (R2, R12, province rankings).
// Specs: PERATURAN-PROYEK.md § 8.1 and the dataviz mark specs:
// bars start at 0, <= 24 px thick, 4 px rounded data end, square at the baseline,
// value at the bar tip, tooltip on hover AND keyboard focus, hit area = full row (>= 24 px).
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

export type BarDatum = { key: string; label: string; value: number | null };

const DEFAULT_ROW_HEIGHT = 36;
const MIN_ROW_HEIGHT = 24; // minimum hit area
const MAX_BAR_THICKNESS = 20;
const BAR_AIR = 12; // space between bars of neighboring rows
const BAR_RADIUS = 4;
const LABEL_FONT_SIZE = 12;
const LABEL_CHAR_WIDTH = 6.8; // average glyph width of IBM Plex Sans at 12 px
const LABEL_LINE_HEIGHT = 13;
const MAX_LABEL_LINES = 2;
const LABEL_GAP = 12;
const MAX_LABEL_SHARE = 0.42; // category labels take at most this share of the width
const VALUE_LABEL_SPACE = 72; // room right of the longest bar for its value
const VALUE_LABEL_OFFSET = 6;
const FOCUS_RING_INSET = 1;
const DIMMED_OPACITY = 0.55;

type HorizontalBarChartProps = {
  data: readonly BarDatum[];
  /** Accessible name of the chart. */
  title: string;
  /** Accessible description: what is plotted, unit, period. */
  description: string;
  unit: Unit;
  decimals?: number;
  rowHeight?: number;
  /**
   * Emphasis mode for many entities (e.g. 38 provinces): the highlighted bar is blue, all others gray.
   * Without it, every bar uses the first categorical color.
   */
  emphasis?: boolean;
  highlightKey?: string | null;
};

export function HorizontalBarChart({
  data,
  title,
  description,
  unit,
  decimals = 0,
  rowHeight = DEFAULT_ROW_HEIGHT,
  emphasis = false,
  highlightKey = null,
}: HorizontalBarChartProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } =
    useTooltip<BarDatum>();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const rowRefs = useRef<(SVGGElement | null)[]>([]);

  const rowSize = Math.max(MIN_ROW_HEIGHT, rowHeight);
  const barThickness = Math.min(MAX_BAR_THICKNESS, rowSize - BAR_AIR);
  const height = data.length * rowSize;
  const longestLabel = Math.max(0, ...data.map((datum) => datum.label.length));
  const labelWidth = Math.min(longestLabel * LABEL_CHAR_WIDTH + LABEL_GAP, width * MAX_LABEL_SHARE);
  // Labels that do not fit wrap to a second line instead of being clipped.
  const maxLabelChars = Math.max(1, Math.floor((labelWidth - LABEL_GAP) / LABEL_CHAR_WIDTH));
  const labelLines = data.map((datum) => wrapWords(datum.label, maxLabelChars, MAX_LABEL_LINES));
  const plotWidth = Math.max(0, width - labelWidth - VALUE_LABEL_SPACE);
  const values = data.map((datum) => datum.value).filter((value): value is number => value !== null);
  if (values.some((value) => value < 0)) throw new Error("HorizontalBarChart supports values >= 0 only");
  const x = scaleLinear<number>({ domain: [0, Math.max(...values, 0) || 1], range: [0, plotWidth] });

  // Compact at the bar tip; full value in the tooltip and for screen readers.
  const formatShort = (value: number) => formatValue(value, unit, { decimals, compact: true });
  const format = (value: number | null) =>
    value === null ? EMPTY_VALUE_LABEL : formatValue(value, unit, { decimals });

  function barColor(key: string): string {
    if (!emphasis) return "var(--viz-1)";
    return key === highlightKey ? "var(--viz-accent)" : "var(--viz-muted)";
  }

  function show(datum: BarDatum, index: number) {
    showTooltip({
      tooltipData: datum,
      tooltipLeft: labelWidth + (datum.value === null ? 0 : x(datum.value)),
      tooltipTop: index * rowSize,
    });
  }

  function hide() {
    setFocusedKey(null);
    hideTooltip();
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
    const last = data.length - 1;
    const next =
      event.key === "ArrowDown"
        ? Math.min(last, index + 1)
        : event.key === "ArrowUp"
          ? Math.max(0, index - 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setActiveIndex(next);
    rowRefs.current[next]?.focus();
  }

  return (
    // Height is known before the width is measured, so the layout never jumps.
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
          <desc
            id={descriptionId}
          >{`${description} Gunakan tombol panah untuk berpindah antar batang.`}</desc>
          {data.map((datum, index) => {
            const top = index * rowSize;
            const barWidth = datum.value === null ? 0 : x(datum.value);
            const valueText = datum.value === null ? EMPTY_VALUE : formatShort(datum.value);
            const highlighted = emphasis && datum.key === highlightKey;
            return (
              <Group
                key={datum.key}
                top={top}
                innerRef={(element) => {
                  rowRefs.current[index] = element;
                }}
                tabIndex={index === activeIndex ? 0 : -1}
                role="img"
                aria-label={`${datum.label}: ${format(datum.value)}`}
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
                {/* Hit area: the whole row, larger than the bar */}
                <rect width={width} height={rowSize} fill="transparent" />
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
                  fontWeight={highlighted ? 600 : 400}
                  fill={highlighted ? "var(--foreground)" : "var(--muted-foreground)"}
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
                {barWidth > 0 && (
                  <BarRounded
                    x={labelWidth}
                    y={(rowSize - barThickness) / 2}
                    width={barWidth}
                    height={barThickness}
                    radius={BAR_RADIUS}
                    right
                    className="draw-bar-x"
                    fill={barColor(datum.key)}
                    opacity={tooltipOpen && tooltipData?.key !== datum.key ? DIMMED_OPACITY : 1}
                  />
                )}
                <text
                  x={labelWidth + barWidth + VALUE_LABEL_OFFSET}
                  y={rowSize / 2}
                  dominantBaseline="central"
                  fontSize={LABEL_FONT_SIZE}
                  fontWeight={highlighted ? 600 : 500}
                  fill="var(--foreground)"
                  className="draw-fade-late"
                >
                  {valueText}
                </text>
              </Group>
            );
          })}
          {/* Baseline at 0 */}
          <line x1={labelWidth} x2={labelWidth} y1={0} y2={height} stroke="var(--viz-axis)" strokeWidth={1} />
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
        </TooltipWithBounds>
      )}
    </div>
  );
}
