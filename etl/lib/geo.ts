// Geometry helpers for the province map (scripts/build-province-map.ts).
// Lon/lat -> Mercator -> fitted SVG coordinates, small-island filter, Douglas-Peucker simplification,
// and SVG path output. Pure functions, no dependencies.

export type Point = [number, number];
export type Ring = Point[];
/** One polygon: the outer ring, then holes. */
export type Polygon = Ring[];

const DEG = Math.PI / 180;

/** Spherical Mercator for one lon/lat point, in radians-based units (y grows to the north). */
export function mercator([lon, lat]: Point): Point {
  return [lon * DEG, Math.log(Math.tan(Math.PI / 4 + (lat * DEG) / 2))];
}

export type Fit = { scale: number; offsetX: number; offsetY: number; width: number; height: number };

/** Scale and offsets that fit projected points into `width`, with `padding` on every side. y is flipped for SVG. */
export function fitToWidth(points: readonly Point[], width: number, padding: number): Fit {
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = (width - padding * 2) / (maxX - minX);
  return {
    scale,
    offsetX: padding - minX * scale,
    offsetY: padding + maxY * scale,
    width,
    height: Math.ceil((maxY - minY) * scale + padding * 2),
  };
}

export function applyFit([x, y]: Point, fit: Fit): Point {
  return [x * fit.scale + fit.offsetX, fit.offsetY - y * fit.scale];
}

/** Absolute area of a ring (shoelace formula). */
export function ringArea(ring: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

/** Area-weighted centroid of a ring; the vertex mean when the area is 0. */
export function ringCentroid(ring: readonly Point[]): Point {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const cross = x1 * y2 - x2 * y1;
    area += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  if (area === 0) {
    const n = ring.length;
    return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * area), cy / (3 * area)];
}

function distanceToSegment([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Douglas-Peucker simplification of an open line. Keeps both ends. Iterative (no deep recursion). */
export function simplifyLine(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return [...points];
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let farthest = -1;
    let maxDistance = tolerance;
    for (let i = start + 1; i < end; i++) {
      const distance = distanceToSegment(points[i], points[start], points[end]);
      if (distance > maxDistance) {
        maxDistance = distance;
        farthest = i;
      }
    }
    if (farthest >= 0) {
      keep[farthest] = true;
      stack.push([start, farthest], [farthest, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/**
 * Simplifies a closed ring: split at the point farthest from the first point, simplify both halves.
 * Returns the ring without the repeated closing point, or null when fewer than 3 points remain.
 */
export function simplifyRing(ring: readonly Point[], tolerance: number): Ring | null {
  const open =
    ring.length > 1 && ring[0][0] === ring.at(-1)![0] && ring[0][1] === ring.at(-1)![1]
      ? ring.slice(0, -1)
      : [...ring];
  if (open.length < 3) return null;
  let split = 1;
  let best = -1;
  for (let i = 1; i < open.length; i++) {
    const distance = Math.hypot(open[i][0] - open[0][0], open[i][1] - open[0][1]);
    if (distance > best) {
      best = distance;
      split = i;
    }
  }
  const first = simplifyLine(open.slice(0, split + 1), tolerance);
  const second = simplifyLine([...open.slice(split), open[0]], tolerance);
  const result = [...first, ...second.slice(1, -1)];
  return result.length >= 3 ? result : null;
}

/**
 * Drops small islands and holes. A polygon stays when its outer ring is at least `minArea`,
 * or when it is the largest polygon of the province (every province keeps its main island).
 */
export function dropSmallParts(polygons: readonly Polygon[], minArea: number): Polygon[] {
  if (polygons.length === 0) return [];
  const areas = polygons.map((polygon) => ringArea(polygon[0]));
  const largest = areas.indexOf(Math.max(...areas));
  return polygons
    .filter((_, i) => i === largest || areas[i] >= minArea)
    .map(([outer, ...holes]) => [outer, ...holes.filter((hole) => ringArea(hole) >= minArea)]);
}

/** SVG path data for polygons, coordinates rounded to `decimals`. Rings are closed with "Z". */
export function toPath(polygons: readonly Polygon[], decimals = 1): string {
  const n = (value: number) => String(Number(value.toFixed(decimals)));
  return polygons
    .flatMap((polygon) => polygon)
    .map((ring) => `M${ring.map(([x, y]) => `${n(x)},${n(y)}`).join("L")}Z`)
    .join("");
}

/** Even-odd test: is the point inside the polygons (holes and overlapping parts cancel out)? */
export function pointInPolygons([px, py]: Point, polygons: readonly Polygon[]): boolean {
  let inside = false;
  for (const ring of polygons.flat()) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

export type Rect = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * Sutherland-Hodgman clip of a ring against an axis-aligned rectangle (a convex clip window).
 * Returns null when fewer than 3 points remain. Used to cut neighbor countries to the map view.
 */
export function clipRingToRect(ring: readonly Point[], rect: Rect): Ring | null {
  const edges: { inside: (p: Point) => boolean; cross: (a: Point, b: Point) => Point }[] = [
    { inside: (p) => p[0] >= rect.minX, cross: (a, b) => atX(a, b, rect.minX) },
    { inside: (p) => p[0] <= rect.maxX, cross: (a, b) => atX(a, b, rect.maxX) },
    { inside: (p) => p[1] >= rect.minY, cross: (a, b) => atY(a, b, rect.minY) },
    { inside: (p) => p[1] <= rect.maxY, cross: (a, b) => atY(a, b, rect.maxY) },
  ];
  let output: Point[] = [...ring];
  for (const edge of edges) {
    const input = output;
    output = [];
    for (let i = 0; i < input.length; i++) {
      const current = input[i];
      const previous = input[(i + input.length - 1) % input.length];
      if (edge.inside(current)) {
        if (!edge.inside(previous)) output.push(edge.cross(previous, current));
        output.push(current);
      } else if (edge.inside(previous)) {
        output.push(edge.cross(previous, current));
      }
    }
    if (output.length === 0) return null;
  }
  return output.length >= 3 ? output : null;
}

function atX([ax, ay]: Point, [bx, by]: Point, x: number): Point {
  return [x, ay + ((by - ay) * (x - ax)) / (bx - ax)];
}

function atY([ax, ay]: Point, [bx, by]: Point, y: number): Point {
  return [ax + ((bx - ax) * (y - ay)) / (by - ay), y];
}

/**
 * A point for a tooltip or focus anchor that lies on the province's land: samples a grid over the
 * province, keeps the points inside both `area` and `land`, and returns the kept point nearest to
 * their mean (so it stays on land even for curved shapes). Falls back to the centroid of `area`.
 */
export function anchorPoint(area: readonly Polygon[], land: readonly Polygon[], step: number): Point {
  const points = area.flat(2);
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const samples: Point[] = [];
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) {
    for (let y = Math.min(...ys) + step / 2; y < Math.max(...ys); y += step) {
      if (pointInPolygons([x, y], area) && pointInPolygons([x, y], land)) samples.push([x, y]);
    }
  }
  if (samples.length === 0) {
    const largest = area.reduce((a, b) => (ringArea(b[0]) > ringArea(a[0]) ? b : a));
    return ringCentroid(largest[0]);
  }
  const mx = samples.reduce((sum, p) => sum + p[0], 0) / samples.length;
  const my = samples.reduce((sum, p) => sum + p[1], 0) / samples.length;
  return samples.reduce((best, p) =>
    Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(best[0] - mx, best[1] - my) ? p : best,
  );
}
