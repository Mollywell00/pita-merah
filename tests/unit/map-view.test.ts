import { describe, expect, it } from "vitest";
import {
  FULL_VIEW,
  MAX_ZOOM,
  centerOn,
  clampView,
  isInView,
  panBy,
  zoomAt,
  zoomCenter,
} from "@/lib/map-view";

const SIZE = { width: 1000, height: 400 };

describe("map view", () => {
  it("keeps the zoom between 1x and 8x and the view inside the map", () => {
    expect(clampView({ k: 0.5, x: -10, y: -10 }, SIZE)).toEqual(FULL_VIEW);
    expect(clampView({ k: 20, x: 5000, y: 5000 }, SIZE)).toEqual({ k: MAX_ZOOM, x: 875, y: 350 });
  });

  it("zooms around the middle of the view", () => {
    expect(zoomCenter(FULL_VIEW, 2, SIZE)).toEqual({ k: 2, x: 250, y: 100 });
    expect(zoomCenter({ k: 2, x: 250, y: 100 }, 0.5, SIZE)).toEqual(FULL_VIEW);
  });

  it("keeps the map point under the anchor in place", () => {
    const anchor = { x: 400, y: 300 };
    const view = zoomAt(FULL_VIEW, 2, anchor, SIZE);
    // Screen share of the anchor is the same before and after: (anchor - x) * k / width.
    expect(((anchor.x - view.x) * view.k) / SIZE.width).toBeCloseTo(anchor.x / SIZE.width);
    expect(((anchor.y - view.y) * view.k) / SIZE.height).toBeCloseTo(anchor.y / SIZE.height);
  });

  it("does not zoom past 8x", () => {
    expect(zoomCenter({ k: 8, x: 0, y: 0 }, 2, SIZE).k).toBe(MAX_ZOOM);
  });

  it("pans within the map edges", () => {
    const view = { k: 2, x: 250, y: 100 };
    expect(panBy(view, 100, -50, SIZE)).toEqual({ k: 2, x: 350, y: 50 });
    expect(panBy(view, 10_000, 10_000, SIZE)).toEqual({ k: 2, x: 500, y: 200 });
    // At 1x the whole map is visible: nothing to pan.
    expect(panBy(FULL_VIEW, 100, 100, SIZE)).toEqual(FULL_VIEW);
  });

  it("centers a point and tells whether a point is in view", () => {
    const view = centerOn({ k: 4, x: 0, y: 0 }, { x: 500, y: 200 }, SIZE);
    expect(view).toEqual({ k: 4, x: 375, y: 150 });
    expect(isInView(view, { x: 500, y: 200 }, SIZE)).toBe(true);
    expect(isInView(view, { x: 100, y: 200 }, SIZE)).toBe(false);
    // Near the map corner, centering stops at the edge.
    expect(centerOn({ k: 4, x: 0, y: 0 }, { x: 10, y: 10 }, SIZE)).toEqual({ k: 4, x: 0, y: 0 });
  });
});
