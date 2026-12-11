// Zoom and pan of the province map, in map units (the geo file's view box). Pure functions:
// the map component keeps one MapView in state and turns it into the SVG viewBox.

export type MapView = { k: number; x: number; y: number };
export type MapSize = { width: number; height: number };
export type MapPoint = { x: number; y: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;
export const FULL_VIEW: MapView = { k: 1, x: 0, y: 0 };

/** Width and height of the visible part of the map, in map units. */
export function viewSize(view: MapView, size: MapSize): MapSize {
  return { width: size.width / view.k, height: size.height / view.k };
}

/** Keeps the zoom between 1x and 8x and the visible part inside the map. */
export function clampView(view: MapView, size: MapSize): MapView {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.k));
  const visible = viewSize({ ...view, k }, size);
  return {
    k,
    x: Math.min(size.width - visible.width, Math.max(0, view.x)),
    y: Math.min(size.height - visible.height, Math.max(0, view.y)),
  };
}

/** Zooms by `factor`; the map point under `anchor` stays where it is on the screen. */
export function zoomAt(view: MapView, factor: number, anchor: MapPoint, size: MapSize): MapView {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.k * factor));
  const ratio = view.k / k;
  return clampView(
    { k, x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio },
    size,
  );
}

/** Zooms by `factor` around the middle of the visible part. */
export function zoomCenter(view: MapView, factor: number, size: MapSize): MapView {
  const visible = viewSize(view, size);
  return zoomAt(view, factor, { x: view.x + visible.width / 2, y: view.y + visible.height / 2 }, size);
}

/** Moves the visible part by (dx, dy) map units. */
export function panBy(view: MapView, dx: number, dy: number, size: MapSize): MapView {
  return clampView({ ...view, x: view.x + dx, y: view.y + dy }, size);
}

/** Puts `point` in the middle of the visible part (as far as the map edges allow). */
export function centerOn(view: MapView, point: MapPoint, size: MapSize): MapView {
  const visible = viewSize(view, size);
  return clampView({ ...view, x: point.x - visible.width / 2, y: point.y - visible.height / 2 }, size);
}

/** True when `point` is inside the visible part, at least `margin` (share of the view) from its edges. */
export function isInView(view: MapView, point: MapPoint, size: MapSize, margin = 0.1): boolean {
  const visible = viewSize(view, size);
  const mx = visible.width * margin;
  const my = visible.height * margin;
  return (
    point.x >= view.x + mx &&
    point.x <= view.x + visible.width - mx &&
    point.y >= view.y + my &&
    point.y <= view.y + visible.height - my
  );
}
