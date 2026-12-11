"use client";

// Province choropleth (R8, R10). Specs: PERATURAN-PROYEK.md § 8 and the dataviz rules:
// one sequential hue (5 quantile classes, light = low, dark = high), "no data" as a hatch texture,
// a legend, tooltip on hover AND keyboard focus, the ranking chart + table as the exact read-out.
// Geometry: public/geo/provinces.json (scripts/build-province-map.ts). The province areas reach into
// the sea, so every province is clipped to Indonesia's land with one shared <clipPath>.
// The active province rises (CSS animation .map-lift in globals.css); with reduced motion it
// does not move and its thicker outline marks it.
// Keyboard: one Tab stop for the map, then arrow keys / Home / End move between provinces (code order,
// which runs roughly west to east).
// Zoom (lib/map-view.ts): buttons, double click, or + / - / 0 on a focused province; drag to pan.
// Small provinces (DKI Jakarta, DI Yogyakarta) get a hover target large enough for a cursor.
// The mouse wheel does not zoom, so it keeps scrolling the page.

import { useParentSize } from "@visx/responsive";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import { Minus, Plus, RotateCcw } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import type { Unit } from "@/etl/lib/types";
import { CHOROPLETH_CLASSES, classIndex, legendClasses, quantileBreaks } from "@/lib/choropleth";
import { rankOf } from "@/lib/answers";
import { EMPTY_VALUE_LABEL, formatValue } from "@/lib/format";
import {
  FULL_VIEW,
  MAX_ZOOM,
  MIN_ZOOM,
  type MapPoint,
  type MapView,
  centerOn,
  isInView,
  panBy,
  viewSize,
  zoomAt,
  zoomCenter,
} from "@/lib/map-view";
import { cn } from "@/lib/utils";

export const GEO_URL = "/geo/provinces.json";
/** View box of the generated file; the placeholder uses it so the layout does not jump. */
export const MAP_VIEW = { width: 1000, height: 400 } as const;

const SEQUENTIAL = Array.from({ length: CHOROPLETH_CLASSES }, (_, i) => `var(--viz-seq-${i + 1})`);
const LIFT_PX = 4; // how far the active province rises, in screen pixels
const SHADOW_BLUR_PX = 3;
const SHADOW_OFFSET_PX = 2;
const BORDER_PX = 1;
const OUTLINE_PX = 2;
/** The filter's province has a dashed outline, so it does not read as hovered (solid, lifted). */
const SELECTED_DASH = "5 3";
const ACTIVE_OUTLINE_PX = 2.5;
const HALO_PX = 2; // surface-colored band under an outline, so it reads on dark fills too
const HATCH_SIZE = 6;
const ZOOM_STEP = 2;
const DRAG_THRESHOLD_PX = 3; // a smaller move is a click, not a pan

export type MapDatum = { key: string; label: string; value: number | null };

type GeoProvince = { code: string; name: string; cx: number; cy: number; d: string };
type GeoFile = {
  width: number;
  height: number;
  attribution: string;
  license: string;
  licenseUrl: string;
  note: string;
  land: string;
  neighbors: string;
  provinces: GeoProvince[];
};

// One request per page, shared by every map on it.
let geoRequest: Promise<GeoFile> | null = null;

function loadGeo(): Promise<GeoFile> {
  geoRequest ??= fetch(GEO_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`Map file answered HTTP ${response.status}`);
      return response.json() as Promise<GeoFile>;
    })
    .catch((error: unknown) => {
      geoRequest = null; // allow a retry on the next mount
      throw error;
    });
  return geoRequest;
}

/** Loads the map file when the map is near the viewport. */
function useGeo(target: React.RefObject<HTMLElement | null>): GeoFile | "error" | null {
  const [geo, setGeo] = useState<GeoFile | "error" | null>(null);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadGeo().then(
          (file) => !cancelled && setGeo(file),
          () => !cancelled && setGeo("error"),
        );
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [target]);
  return geo;
}

type ProvinceMapProps = {
  data: readonly MapDatum[];
  /** Accessible name of the map. */
  title: string;
  /** Accessible description: what is plotted, unit, period. */
  description: string;
  unit: Unit;
  decimals?: number;
  /** Province chosen in the global filter: drawn with a thick outline. */
  selected?: string | null;
};

type TooltipDatum = { code: string };

export function ProvinceMap({
  data,
  title,
  description,
  unit,
  decimals = 0,
  selected = null,
}: ProvinceMapProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ids = {
    title: `${uid}-title`,
    description: `${uid}-desc`,
    land: `${uid}-land`,
    selected: `${uid}-selected`,
    active: `${uid}-active`,
    hatch: `${uid}-hatch`,
    shadow: `${uid}-shadow`,
  };
  const { parentRef, width } = useParentSize({ debounceTime: 50 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const setContainer = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      parentRef(node);
    },
    [parentRef],
  );
  const geo = useGeo(containerRef);
  const { tooltipData, tooltipLeft, tooltipTop, tooltipOpen, showTooltip, hideTooltip } =
    useTooltip<TooltipDatum>();
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [tabIndex, setTabIndex] = useState(0);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const [view, setView] = useState<MapView>(FULL_VIEW);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; view: MapView; moved: boolean } | null>(null);

  const valueByCode = new Map(data.map((datum) => [datum.key, datum.value]));
  const values = data.map((datum) => datum.value).filter((value): value is number => value !== null);
  const breaks = quantileBreaks(values);
  // Same rule as the answer sentence (rankOf), so the tooltip and the answer never disagree.
  const ranked = data.flatMap((datum) =>
    datum.value === null ? [] : [{ code: datum.key, name: datum.label, value: datum.value }],
  );
  const ranks = new Map(ranked.map((item) => [item.code, rankOf(ranked, item.code)!]));
  const hasMissing = data.some((datum) => datum.value === null);

  const format = (value: number | null) =>
    value === null ? EMPTY_VALUE_LABEL : formatValue(value, unit, { decimals });
  const formatShort = (value: number) => formatValue(value, unit, { decimals, compact: true });
  const fillOf = (code: string) => {
    const value = valueByCode.get(code) ?? null;
    return value === null ? `url(#${ids.hatch})` : SEQUENTIAL[classIndex(value, breaks)];
  };
  const labelOf = (province: GeoProvince) => {
    const value = valueByCode.get(province.code) ?? null;
    const rank = ranks.get(province.code);
    return rank === undefined
      ? `${province.name}: ${EMPTY_VALUE_LABEL}`
      : `${province.name}: ${format(value)}, peringkat ${rank} dari ${ranks.size}`;
  };

  if (geo === "error") {
    return (
      <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
        Peta tidak dapat dimuat. Peringkat dan tabel di bawah memuat semua nilai.
      </p>
    );
  }

  const provinces = geo?.provinces ?? [];
  const size = { width: geo?.width ?? MAP_VIEW.width, height: geo?.height ?? MAP_VIEW.height };
  const visible = viewSize(view, size);
  const scale = geo && width > 0 ? width / visible.width : 1; // screen pixels per map unit
  /** Screen position (inside the map box) of a map point, in a given view. */
  const toScreen = (point: MapPoint, at: MapView = view) => {
    const atScale = width > 0 ? (width * at.k) / size.width : 1;
    return { x: (point.x - at.x) * atScale, y: (point.y - at.y) * atScale };
  };
  const active = provinces.find((province) => province.code === activeCode) ?? null;
  const selectedProvince = provinces.find((province) => province.code === selected) ?? null;

  function activate(index: number, anchor: { x: number; y: number }) {
    const province = provinces[index];
    setActiveCode(province.code);
    showTooltip({ tooltipData: { code: province.code }, tooltipLeft: anchor.x, tooltipTop: anchor.y });
  }

  function deactivate() {
    setActiveCode(null);
    hideTooltip();
  }

  // A new view moves every province under the tooltip: close it.
  function changeView(next: MapView) {
    deactivate();
    setView(next);
  }

  /**
   * Pointer position in screen pixels inside the map box. Not visx localPoint: on a <path> it
   * returns view-box units, which differ from pixels whenever the map is not 1000 px wide or zoomed.
   */
  function screenPointOf(event: { clientX: number; clientY: number }): MapPoint | null {
    const rect = containerRef.current?.getBoundingClientRect();
    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
  }

  /** Map point under a pointer event on the map. */
  function mapPointOf(event: { clientX: number; clientY: number }): MapPoint | null {
    const point = screenPointOf(event);
    return point ? { x: view.x + point.x / scale, y: view.y + point.y / scale } : null;
  }

  function onDragStart(event: PointerEvent<SVGSVGElement>) {
    if (view.k <= MIN_ZOOM || !event.isPrimary || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view, moved: false };
  }

  function onDragMove(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      start.moved = true;
      // Capture only once the pointer really pans, so a plain hover keeps reaching the provinces.
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      deactivate();
    }
    setView(panBy(start.view, -dx / scale, -dy / scale, size));
  }

  function onDragEnd(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  /** Moves the view so a province reached with the keyboard is on screen. */
  function viewFor(province: GeoProvince): MapView {
    const center = { x: province.cx, y: province.cy };
    return view.k > MIN_ZOOM && !isInView(view, center, size) ? centerOn(view, center, size) : view;
  }

  function onKeyDown(event: KeyboardEvent<SVGPathElement>, index: number) {
    const zoomKeys: Record<string, number> = { "+": ZOOM_STEP, "=": ZOOM_STEP, "-": 1 / ZOOM_STEP };
    if (event.key in zoomKeys || event.key === "0") {
      event.preventDefault();
      const province = provinces[index];
      const next =
        event.key === "0"
          ? FULL_VIEW
          : zoomAt(view, zoomKeys[event.key], { x: province.cx, y: province.cy }, size);
      setView(next);
      activate(index, toScreen({ x: province.cx, y: province.cy }, next));
      return;
    }
    const last = provinces.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? Math.min(last, index + 1)
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? Math.max(0, index - 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setTabIndex(next);
    pathRefs.current[next]?.focus();
  }

  /** Outline of one province: inland borders (area clipped to land) + its coast (land clipped to area). */
  function outline(land: string, province: GeoProvince, clipId: string, strokeWidth: number, dash?: string) {
    const lines = (stroke: string, width: number, dashArray?: string) => {
      const props = {
        fill: "none",
        stroke,
        strokeWidth: width,
        strokeDasharray: dashArray,
        strokeLinejoin: "round" as const,
        vectorEffect: "non-scaling-stroke" as const,
      };
      return (
        <>
          <path d={province.d} clipPath={`url(#${ids.land})`} {...props} />
          <path d={land} clipPath={`url(#${clipId})`} {...props} />
        </>
      );
    };
    return (
      <>
        {lines("var(--viz-surface)", strokeWidth + HALO_PX * 2)}
        {lines("var(--foreground)", strokeWidth, dash)}
      </>
    );
  }

  const tooltipProvince = provinces.find((province) => province.code === tooltipData?.code);
  const tooltipValue = tooltipProvince ? (valueByCode.get(tooltipProvince.code) ?? null) : null;
  const tooltipRank = tooltipProvince ? ranks.get(tooltipProvince.code) : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={setContainer}
        className="relative w-full"
        style={{ aspectRatio: `${geo?.width ?? MAP_VIEW.width} / ${geo?.height ?? MAP_VIEW.height}` }}
      >
        {!geo && <div className="absolute inset-0 rounded-md bg-muted/50" aria-hidden />}
        {geo && width > 0 && (
          <svg
            viewBox={`${view.x} ${view.y} ${visible.width} ${visible.height}`}
            className={cn(
              "absolute inset-0 h-full w-full rounded-md",
              view.k > MIN_ZOOM ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default",
            )}
            // Zoomed in, a finger drag pans the map instead of scrolling the page.
            style={{ touchAction: view.k > MIN_ZOOM ? "none" : "auto" }}
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
            onDoubleClick={(event) => {
              const point = mapPointOf(event);
              if (point) changeView(zoomAt(view, ZOOM_STEP, point, size));
            }}
            data-map-view={`${view.k} ${Math.round(view.x)} ${Math.round(view.y)}`}
            role="group"
            aria-labelledby={ids.title}
            aria-describedby={ids.description}
            data-province-map
          >
            <title id={ids.title}>{title}</title>
            <desc id={ids.description}>
              {`${description} Gunakan tombol panah untuk berpindah antar provinsi, tombol + dan − untuk memperbesar dan memperkecil, dan 0 untuk ukuran semula.`}
            </desc>
            <defs>
              <clipPath id={ids.land}>
                <path d={geo.land} />
              </clipPath>
              {selectedProvince && (
                <clipPath id={ids.selected}>
                  <path d={selectedProvince.d} />
                </clipPath>
              )}
              {active && (
                <clipPath id={ids.active}>
                  <path d={active.d} />
                </clipPath>
              )}
              <pattern
                id={ids.hatch}
                width={HATCH_SIZE / scale}
                height={HATCH_SIZE / scale}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width={HATCH_SIZE / scale} height={HATCH_SIZE / scale} fill="var(--viz-grid)" />
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={HATCH_SIZE / scale}
                  stroke="var(--viz-muted)"
                  strokeWidth={2 / scale}
                />
              </pattern>
              <filter id={ids.shadow} x="-20%" y="-20%" width="140%" height="160%">
                <feDropShadow
                  dx={0}
                  dy={SHADOW_OFFSET_PX / scale}
                  stdDeviation={SHADOW_BLUR_PX / scale}
                  floodColor="#000000"
                  floodOpacity={0.35}
                />
              </filter>
            </defs>

            {/* Neighbor countries: gray context, not data */}
            <path d={geo.neighbors} fill="var(--viz-context)" aria-hidden />

            {/* Provinces, cut to the land. The active one leaves a gray socket while it is lifted. */}
            <g clipPath={`url(#${ids.land})`} className="draw-fade">
              {provinces.map((province, index) => (
                <path
                  key={province.code}
                  ref={(element) => {
                    pathRefs.current[index] = element;
                  }}
                  d={province.d}
                  fill={province.code === activeCode ? "var(--viz-grid)" : fillOf(province.code)}
                  stroke="var(--viz-surface)"
                  strokeWidth={BORDER_PX}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  tabIndex={index === tabIndex ? 0 : -1}
                  role="img"
                  aria-label={labelOf(province)}
                  data-province={province.code}
                  className="outline-none"
                  onPointerMove={(event) => {
                    if (drag.current?.moved) return;
                    activate(index, screenPointOf(event) ?? toScreen({ x: province.cx, y: province.cy }));
                  }}
                  onPointerLeave={deactivate}
                  onFocus={() => {
                    setTabIndex(index);
                    const next = viewFor(province);
                    setView(next);
                    activate(index, toScreen({ x: province.cx, y: province.cy }, next));
                  }}
                  onBlur={deactivate}
                  onKeyDown={(event) => onKeyDown(event, index)}
                />
              ))}
            </g>

            {selectedProvince && selectedProvince.code !== activeCode && (
              <g pointerEvents="none" aria-hidden data-selected-province={selectedProvince.code}>
                {outline(geo.land, selectedProvince, ids.selected, OUTLINE_PX, SELECTED_DASH)}
              </g>
            )}

            {active && (
              <g
                key={active.code}
                className="map-lift"
                style={{ "--map-lift": `${-LIFT_PX / scale}px` } as CSSProperties}
                pointerEvents="none"
                aria-hidden
                data-active-province={active.code}
              >
                <g filter={`url(#${ids.shadow})`}>
                  <path d={active.d} fill={fillOf(active.code)} clipPath={`url(#${ids.land})`} />
                </g>
                {outline(geo.land, active, ids.active, ACTIVE_OUTLINE_PX)}
              </g>
            )}
          </svg>
        )}
        {geo && width > 0 && (
          <div className="absolute top-2 right-2 flex gap-1" role="group" aria-label="Zoom peta">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Perbesar peta"
              disabled={view.k >= MAX_ZOOM}
              onClick={() => changeView(zoomCenter(view, ZOOM_STEP, size))}
            >
              <Plus aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Perkecil peta"
              disabled={view.k <= MIN_ZOOM}
              onClick={() => changeView(zoomCenter(view, 1 / ZOOM_STEP, size))}
            >
              <Minus aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Kembalikan ukuran peta"
              disabled={view.k <= MIN_ZOOM}
              onClick={() => changeView(FULL_VIEW)}
            >
              <RotateCcw aria-hidden />
            </Button>
            <p role="status" className="sr-only">
              {view.k > MIN_ZOOM ? `Peta diperbesar ${view.k} kali` : "Peta ukuran semula"}
            </p>
          </div>
        )}
        {tooltipOpen && tooltipProvince && (
          <TooltipWithBounds
            left={tooltipLeft}
            top={tooltipTop}
            unstyled
            applyPositionStyle
            className="pointer-events-none z-10 rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
          >
            <p className="font-semibold">{format(tooltipValue)}</p>
            <p className="text-xs text-muted-foreground">{tooltipProvince.name}</p>
            {tooltipRank !== undefined && (
              <p className="text-xs text-muted-foreground">
                Peringkat {tooltipRank} dari {ranks.size}
              </p>
            )}
          </TooltipWithBounds>
        )}
      </div>

      <ul
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"
        aria-label="Legenda peta"
      >
        {legendClasses(values, breaks).map((item) => (
          <li key={item.index} className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm" style={{ background: SEQUENTIAL[item.index] }} aria-hidden />
            <span className="tabular">
              {item.min === item.max
                ? formatShort(item.min)
                : `${formatShort(item.min)} – ${formatShort(item.max)}`}
            </span>
          </li>
        ))}
        {hasMissing && (
          <li className="flex items-center gap-1.5">
            <span
              className="size-3 rounded-sm border"
              style={{
                background:
                  "repeating-linear-gradient(45deg, var(--viz-muted) 0 1.5px, var(--viz-grid) 1.5px 4px)",
              }}
              aria-hidden
            />
            <span>{EMPTY_VALUE_LABEL}</span>
          </li>
        )}
      </ul>
      {geo && (
        <p className="text-xs text-muted-foreground">
          Peta: {geo.attribution} (
          <a href={geo.licenseUrl} className="underline underline-offset-2" target="_blank" rel="noreferrer">
            ODbL
          </a>
          ), daratan Natural Earth. {geo.note}
        </p>
      )}
    </div>
  );
}
