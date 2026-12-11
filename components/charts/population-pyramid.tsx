"use client";

// Population pyramid (R13): male bars to the left, female bars to the right, one shared scale.
// Rounded data ends point outward; the baseline at the center stays square.
// One tooltip per age group lists both series. Keyboard: one Tab stop, arrow keys move between rows.

import { Group } from "@visx/group";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { BarRounded } from "@visx/shape";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { EMPTY_VALUE_LABEL, formatCompact, formatNumber } from "@/lib/format";

export type PyramidDatum = { key: string; label: string; male: number | null; female: number | null };

const ROW_HEIGHT = 22;
const BAR_THICKNESS = 18;
const BAR_RADIUS = 4;
const CENTER_WIDTH = 48; // age labels between the two halves
const AXIS_HEIGHT = 24;
const FONT_SIZE = 12;
const TICKS_PER_SIDE = 3;
const DIMMED_OPACITY = 0.55;
const COLORS = { male: "var(--viz-1)", female: "var(--viz-2)" } as const;
const SERIES_LABELS = { male: "Laki-laki", female: "Perempuan" } as const;

type PopulationPyramidProps = {
  /** Rows from the youngest to the oldest group. The oldest is drawn on top. */
  data: readonly PyramidDatum[];
  title: string;
  description: string;
};

function formatPerson(value: number | null): string {
  return value === null ? EMPTY_VALUE_LABEL : `${formatNumber(value)} jiwa`;
}

export function PopulationPyramid({ data, title, description }: PopulationPyramidProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } =
    useTooltip<PyramidDatum>();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const rowRefs = useRef<(SVGGElement | null)[]>([]);

  const rows = [...data].reverse(); // oldest on top
  const plotHeight = rows.length * ROW_HEIGHT;
  const height = plotHeight + AXIS_HEIGHT;
  const half = Math.max(0, (width - CENTER_WIDTH) / 2);
  const leftEdge = half; // male baseline
  const rightEdge = half + CENTER_WIDTH; // female baseline
  const max = Math.max(1, ...rows.flatMap((row) => [row.male ?? 0, row.female ?? 0]));
  const x = scaleLinear<number>({ domain: [0, max], range: [0, half], nice: true });
  const ticks = x.ticks(TICKS_PER_SIDE).filter((tick) => tick > 0);

  function show(datum: PyramidDatum, index: number) {
    showTooltip({ tooltipData: datum, tooltipLeft: rightEdge, tooltipTop: index * ROW_HEIGHT });
  }

  function hide() {
    setFocusedKey(null);
    hideTooltip();
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
    const last = rows.length - 1;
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
      {/* Legend: two series, so identity never depends on color alone */}
      <div className="flex justify-between text-xs text-muted-foreground" aria-hidden>
        {(["male", "female"] as const).map((sex) => (
          <span key={sex} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs" style={{ background: COLORS[sex] }} />
            {SERIES_LABELS[sex]}
          </span>
        ))}
      </div>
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
              {`${description} Gunakan tombol panah untuk berpindah antar kelompok umur.`}
            </desc>
            {/* Gridlines at the axis ticks, both halves */}
            {ticks.map((tick) => (
              <g key={tick}>
                {[leftEdge - x(tick), rightEdge + x(tick)].map((position) => (
                  <line
                    key={position}
                    x1={position}
                    x2={position}
                    y1={0}
                    y2={plotHeight}
                    stroke="var(--viz-grid)"
                    strokeWidth={1}
                  />
                ))}
              </g>
            ))}
            {rows.map((datum, index) => {
              const maleWidth = datum.male === null ? 0 : x(datum.male);
              const femaleWidth = datum.female === null ? 0 : x(datum.female);
              const dimmed = tooltipOpen && tooltipData?.key !== datum.key;
              return (
                <Group
                  key={datum.key}
                  top={index * ROW_HEIGHT}
                  innerRef={(element) => {
                    rowRefs.current[index] = element;
                  }}
                  tabIndex={index === activeIndex ? 0 : -1}
                  role="img"
                  aria-label={`Umur ${datum.label}: laki-laki ${formatPerson(datum.male)}, perempuan ${formatPerson(datum.female)}`}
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
                  <rect width={width} height={ROW_HEIGHT} fill="transparent" />
                  {focusedKey === datum.key && (
                    <rect
                      x={1}
                      y={1}
                      width={width - 2}
                      height={ROW_HEIGHT - 2}
                      rx={BAR_RADIUS}
                      fill="none"
                      stroke="var(--ring)"
                      strokeWidth={2}
                    />
                  )}
                  {maleWidth > 0 && (
                    <BarRounded
                      x={leftEdge - maleWidth}
                      y={(ROW_HEIGHT - BAR_THICKNESS) / 2}
                      width={maleWidth}
                      height={BAR_THICKNESS}
                      radius={BAR_RADIUS}
                      left
                      className="draw-bar-x-reverse"
                      fill={COLORS.male}
                      opacity={dimmed ? DIMMED_OPACITY : 1}
                    />
                  )}
                  {femaleWidth > 0 && (
                    <BarRounded
                      x={rightEdge}
                      y={(ROW_HEIGHT - BAR_THICKNESS) / 2}
                      width={femaleWidth}
                      height={BAR_THICKNESS}
                      radius={BAR_RADIUS}
                      right
                      className="draw-bar-x"
                      fill={COLORS.female}
                      opacity={dimmed ? DIMMED_OPACITY : 1}
                    />
                  )}
                  <text
                    x={leftEdge + CENTER_WIDTH / 2}
                    y={ROW_HEIGHT / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={FONT_SIZE}
                    fill="var(--muted-foreground)"
                    className="tabular"
                  >
                    {datum.label}
                  </text>
                </Group>
              );
            })}
            {/* Baselines and axis ticks */}
            {[leftEdge, rightEdge].map((position) => (
              <line
                key={position}
                x1={position}
                x2={position}
                y1={0}
                y2={plotHeight}
                stroke="var(--viz-axis)"
                strokeWidth={1}
              />
            ))}
            <g aria-hidden>
              {[0, ...ticks].flatMap((tick) =>
                (tick === 0 ? [leftEdge, rightEdge] : [leftEdge - x(tick), rightEdge + x(tick)]).map(
                  (position) => (
                    <text
                      key={`${tick}-${position}`}
                      x={position}
                      y={plotHeight + AXIS_HEIGHT / 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={FONT_SIZE}
                      fill="var(--muted-foreground)"
                      className="tabular"
                    >
                      {formatCompact(tick)}
                    </text>
                  ),
                ),
              )}
            </g>
          </svg>
        )}
        {tooltipOpen && tooltipData && (
          <TooltipWithBounds
            left={tooltipLeft}
            top={tooltipTop}
            unstyled
            applyPositionStyle
            className="pointer-events-none z-10 flex flex-col gap-1 rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
          >
            <p className="text-xs text-muted-foreground">Umur {tooltipData.label}</p>
            {(["male", "female"] as const).map((sex) => (
              <p key={sex} className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ background: COLORS[sex] }} aria-hidden />
                <span className="font-semibold">{formatPerson(tooltipData[sex])}</span>
                <span className="text-xs text-muted-foreground">{SERIES_LABELS[sex]}</span>
              </p>
            ))}
          </TooltipWithBounds>
        )}
      </div>
    </div>
  );
}
