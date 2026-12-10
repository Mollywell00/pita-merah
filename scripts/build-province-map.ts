// Builds public/geo/provinces.json: simplified SVG paths of the 38 province boundaries.
// Usage:
//   npm run geo              use the cached downloads when they exist, else fetch once
//   npm run geo -- --refresh fetch again
// Sources:
// - Province areas: OpenStreetMap relations (etl/config/province-geo.ts), polygons from the Nominatim
//   lookup API (one request for all provinces, per the Nominatim usage policy). © OpenStreetMap
//   contributors, ODbL. These areas include the sea: OSM draws provincial borders out to sea.
// - Land: Natural Earth 1:10m countries (public domain). Indonesia's land is the clip mask that cuts
//   the sea off the province areas (an SVG clipPath in the browser); neighbor countries are gray context.
// The browser never calls OSM or Natural Earth: it reads the generated static file.

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  OSM_ATTRIBUTION,
  OSM_LICENSE,
  OSM_LICENSE_URL,
  PROVINCE_OSM_RELATIONS,
} from "../etl/config/province-geo.ts";
import { PROVINCES } from "../etl/config/regions.ts";
import {
  type Point,
  type Polygon,
  type Rect,
  anchorPoint,
  applyFit,
  clipRingToRect,
  dropSmallParts,
  fitToWidth,
  mercator,
  ringArea,
  simplifyRing,
  toPath,
} from "../etl/lib/geo.ts";

const ROOT = resolve(import.meta.dirname, "..");
const CACHE_FILE = resolve(ROOT, "data/raw/osm/provinces-nominatim.json");
const OUTPUT_FILE = resolve(ROOT, "public/geo/provinces.json");

const LAND_CACHE_FILE = resolve(ROOT, "data/raw/naturalearth/ne_10m_admin_0_countries.geojson");
const LAND_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson";
const LAND_COUNTRY = "IDN";
const NEIGHBOR_COUNTRIES = ["MYS", "BRN", "SGP", "PHL", "TLS", "PNG", "AUS"];
const NEIGHBOR_MARGIN_PX = 40; // neighbors are cut to the view plus this margin

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/lookup";
const USER_AGENT = "benang-merah-etl/0.1 (portfolio data pipeline)";
const NOMINATIM_THRESHOLD = 0.002; // degrees; server-side pre-simplification

const VIEW_WIDTH = 1000;
const VIEW_PADDING = 16; // room for the lift at the top edge and for neighbor land at the sides
const TOLERANCE_PX = 0.45; // Douglas-Peucker tolerance in view units
const MIN_PART_AREA_PX = 3; // islands and holes smaller than this (in view units²) are dropped
const DECIMALS = 1;
const ANCHOR_STEP_PX = 2; // grid step for the tooltip anchor search

type Geometry =
  { type: "Polygon"; coordinates: Point[][] } | { type: "MultiPolygon"; coordinates: Point[][][] };
type Feature = { properties: { osm_type: string; osm_id: number; name?: string }; geometry: Geometry };
type CountryFeature = { properties: { ADM0_A3: string }; geometry: Geometry };

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function loadFeatures(refresh: boolean): Promise<Feature[]> {
  if (!refresh && (await exists(CACHE_FILE))) {
    console.log(`cache  ${CACHE_FILE}`);
    return JSON.parse(await readFile(CACHE_FILE, "utf8")).features;
  }
  const ids = Object.values(PROVINCE_OSM_RELATIONS).map((id) => `R${id}`);
  const url =
    `${NOMINATIM_URL}?osm_ids=${ids.join(",")}&format=geojson&polygon_geojson=1` +
    `&polygon_threshold=${NOMINATIM_THRESHOLD}`;
  console.log(`fetch  Nominatim lookup (${ids.length} relations, 1 request)`);
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`Nominatim answered HTTP ${response.status}`);
  const text = await response.text();
  await mkdir(dirname(CACHE_FILE), { recursive: true });
  await writeFile(CACHE_FILE, text);
  return JSON.parse(text).features;
}

async function loadCountries(refresh: boolean): Promise<CountryFeature[]> {
  if (refresh || !(await exists(LAND_CACHE_FILE))) {
    console.log("fetch  Natural Earth 1:10m countries");
    const response = await fetch(LAND_URL, { headers: { "User-Agent": USER_AGENT } });
    if (!response.ok) throw new Error(`Natural Earth download answered HTTP ${response.status}`);
    await mkdir(dirname(LAND_CACHE_FILE), { recursive: true });
    await writeFile(LAND_CACHE_FILE, await response.text());
  } else {
    console.log(`cache  ${LAND_CACHE_FILE}`);
  }
  return JSON.parse(await readFile(LAND_CACHE_FILE, "utf8")).features;
}

function polygonsOf(geometry: Geometry): Polygon[] {
  return geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
}

/** Simplifies every ring in view units; drops rings that collapse. */
function simplifyPolygons(polygons: readonly Polygon[]): Polygon[] {
  return polygons
    .map((polygon) => polygon.map((ring) => simplifyRing(ring, TOLERANCE_PX)).filter((ring) => ring !== null))
    .filter((polygon) => polygon.length > 0);
}

async function main(): Promise<void> {
  const refresh = process.argv.includes("--refresh");
  const features = await loadFeatures(refresh);
  const countries = await loadCountries(refresh);
  const codeByRelation = new Map(Object.entries(PROVINCE_OSM_RELATIONS).map(([code, id]) => [id, code]));
  const byCode = new Map<string, Polygon[]>();
  for (const feature of features) {
    const code = codeByRelation.get(feature.properties.osm_id);
    if (feature.properties.osm_type !== "relation" || !code) continue;
    byCode.set(code, polygonsOf(feature.geometry));
  }
  const missing = PROVINCES.filter((province) => !byCode.has(province.code)).map((p) => p.name);
  if (missing.length > 0) throw new Error(`No boundary for: ${missing.join(", ")}`);

  // Project, then fit every province into one view box.
  const fit = fitToWidth(
    [...byCode.values()].flat(3).map((point) => mercator(point as Point)),
    VIEW_WIDTH,
    VIEW_PADDING,
  );

  const project = (polygons: readonly Polygon[]): Polygon[] =>
    polygons.map((polygon) => polygon.map((ring) => ring.map((point) => applyFit(mercator(point), fit))));

  const countryPolygons = (code: string) =>
    countries.filter((country) => country.properties.ADM0_A3 === code).flatMap((c) => polygonsOf(c.geometry));
  const landFull = project(countryPolygons(LAND_COUNTRY));
  if (landFull.length === 0) throw new Error(`No land polygons for ${LAND_COUNTRY}`);
  const land = dropSmallParts(simplifyPolygons(landFull), MIN_PART_AREA_PX);

  const view: Rect = {
    minX: -NEIGHBOR_MARGIN_PX,
    minY: -NEIGHBOR_MARGIN_PX,
    maxX: fit.width + NEIGHBOR_MARGIN_PX,
    maxY: fit.height + NEIGHBOR_MARGIN_PX,
  };
  const neighbors = NEIGHBOR_COUNTRIES.flatMap((code) =>
    project(countryPolygons(code))
      .map((polygon) => [clipRingToRect(polygon[0], view)].filter((ring) => ring !== null))
      .filter((polygon) => polygon.length > 0),
  );
  const neighborsKept = simplifyPolygons(neighbors).filter(
    (polygon) => ringAreaOf(polygon) >= MIN_PART_AREA_PX,
  );

  const provinces = PROVINCES.map((province) => {
    const area = project(byCode.get(province.code)!);
    const kept = dropSmallParts(simplifyPolygons(area), MIN_PART_AREA_PX);
    if (kept.length === 0) throw new Error(`Empty geometry for ${province.name}`);
    const [cx, cy] = anchorPoint(area, landFull, ANCHOR_STEP_PX);
    return {
      code: province.code,
      name: province.name,
      cx: Number(cx.toFixed(DECIMALS)),
      cy: Number(cy.toFixed(DECIMALS)),
      d: toPath(kept, DECIMALS),
    };
  });

  const header = {
    source: "OpenStreetMap (relasi batas provinsi, admin_level=4), poligon dari Nominatim",
    attribution: OSM_ATTRIBUTION,
    license: OSM_LICENSE,
    licenseUrl: OSM_LICENSE_URL,
    landSource: "Natural Earth 1:10m (domain publik)",
    note: "Batas wilayah disederhanakan untuk visualisasi. Bukan batas resmi.",
    generatedAt: new Date().toISOString(),
    width: fit.width,
    height: fit.height,
  };
  const body = `${JSON.stringify(header, null, 2).replace(/\n}$/, "")},\n  "land": ${JSON.stringify(
    toPath(land, DECIMALS),
  )},\n  "neighbors": ${JSON.stringify(toPath(neighborsKept, DECIMALS))},\n  "provinces": [\n${provinces
    .map((province) => `    ${JSON.stringify(province)}`)
    .join(",\n")}\n  ]\n}\n`;
  await mkdir(dirname(OUTPUT_FILE), { recursive: true });
  await writeFile(OUTPUT_FILE, body);
  console.log(
    `ok     ${provinces.length} provinces, view ${fit.width}×${fit.height}, ${(body.length / 1024).toFixed(1)} KB -> ${OUTPUT_FILE}`,
  );
}

function ringAreaOf(polygon: Polygon): number {
  return ringArea(polygon[0]);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
