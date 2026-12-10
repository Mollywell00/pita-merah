// Tahap 2d-2: geometry helpers of the map build, choropleth classes, and the generated map file.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAP_VIEW } from "@/components/charts/province-map";
import { PROVINCES } from "@/etl/config/regions";
import { PROVINCE_OSM_RELATIONS } from "@/etl/config/province-geo";
import {
  type Point,
  type Polygon,
  anchorPoint,
  applyFit,
  clipRingToRect,
  dropSmallParts,
  fitToWidth,
  mercator,
  pointInPolygons,
  ringArea,
  ringCentroid,
  simplifyLine,
  simplifyRing,
  toPath,
} from "@/etl/lib/geo";
import { classIndex, legendClasses, quantileBreaks } from "@/lib/choropleth";

const square = (x: number, y: number, size: number): Point[] => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
];

describe("mercator and fit", () => {
  it("projects the origin to 0 and grows y to the north", () => {
    const [x0, y0] = mercator([0, 0]);
    expect(x0).toBe(0);
    expect(y0).toBeCloseTo(0, 12);
    expect(mercator([0, 10])[1]).toBeGreaterThan(0);
    expect(mercator([0, -10])[1]).toBeCloseTo(-mercator([0, 10])[1]);
  });

  it("fits the extent into the width with padding and flips y", () => {
    const fit = fitToWidth(
      [
        [0, 0],
        [10, 5],
      ],
      120,
      10,
    );
    expect(applyFit([0, 0], fit)).toEqual([10, 60]); // west-south corner: left, bottom
    expect(applyFit([10, 5], fit)).toEqual([110, 10]); // east-north corner: right, top
    expect(fit.height).toBe(70);
  });
});

describe("ring measures", () => {
  it("computes area and centroid of a square", () => {
    expect(ringArea(square(0, 0, 2))).toBe(4);
    expect(ringCentroid(square(0, 0, 2))).toEqual([1, 1]);
  });
});

describe("simplification", () => {
  it("drops points closer to the line than the tolerance and keeps both ends", () => {
    expect(
      simplifyLine(
        [
          [0, 0],
          [1, 0.1],
          [2, 0],
          [3, 5],
        ],
        0.5,
      ),
    ).toEqual([
      [0, 0],
      [2, 0],
      [3, 5],
    ]);
  });

  it("keeps a square and removes the repeated closing point", () => {
    const ring = [...square(0, 0, 10), [0, 0] as Point];
    expect(simplifyRing(ring, 0.5)).toHaveLength(4);
  });

  it("returns null when a ring collapses", () => {
    expect(
      simplifyRing(
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [0, 0],
        ],
        0.5,
      ),
    ).toBeNull();
  });

  it("drops small islands and holes but always keeps the largest part", () => {
    const big: Polygon = [square(0, 0, 10), square(2, 2, 1)];
    const small: Polygon = [square(20, 20, 1)];
    expect(dropSmallParts([small, big], 5)).toEqual([[square(0, 0, 10)]]);
    expect(dropSmallParts([small], 5)).toEqual([small]);
  });

  it("writes closed SVG path data with rounded coordinates", () => {
    expect(
      toPath([
        [
          [
            [0, 0],
            [1.26, 0],
            [1, 1],
          ],
        ],
      ]),
    ).toBe("M0,0L1.3,0L1,1Z");
  });
});

describe("point in polygon, rectangle clip, anchor", () => {
  const withHole: Polygon[] = [[square(0, 0, 10), square(4, 4, 2)]];

  it("treats a hole as outside", () => {
    expect(pointInPolygons([1, 1], withHole)).toBe(true);
    expect(pointInPolygons([5, 5], withHole)).toBe(false);
    expect(pointInPolygons([11, 5], withHole)).toBe(false);
  });

  it("clips a ring to a rectangle", () => {
    const clipped = clipRingToRect(square(-5, -5, 10), { minX: 0, minY: 0, maxX: 10, maxY: 10 });
    expect(clipped).not.toBeNull();
    expect(ringArea(clipped!)).toBeCloseTo(25);
    expect(clipRingToRect(square(20, 20, 1), { minX: 0, minY: 0, maxX: 10, maxY: 10 })).toBeNull();
  });

  it("puts the anchor on land inside the area", () => {
    // Area spans sea and land; land is only its right half.
    const area: Polygon[] = [[square(0, 0, 10)]];
    const land: Polygon[] = [[square(6, 0, 10)]];
    const anchor = anchorPoint(area, land, 1);
    expect(pointInPolygons(anchor, area)).toBe(true);
    expect(pointInPolygons(anchor, land)).toBe(true);
  });
});

describe("choropleth classes", () => {
  const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it("splits values into 5 quantile classes", () => {
    const breaks = quantileBreaks(values);
    expect(breaks).toHaveLength(4);
    expect(breaks.map((value) => Number(value.toFixed(1)))).toEqual([2.8, 4.6, 6.4, 8.2]);
    expect(values.map((value) => classIndex(value, breaks))).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("gives no breaks for no values and the top class for the maximum", () => {
    expect(quantileBreaks([])).toEqual([]);
    expect(classIndex(10, quantileBreaks(values))).toBe(4);
  });

  it("reports the range each class holds and skips empty classes", () => {
    expect(legendClasses(values, quantileBreaks(values))[0]).toEqual({ index: 0, min: 1, max: 2 });
    const same = [5, 5, 5];
    expect(legendClasses(same, quantileBreaks(same))).toEqual([{ index: 4, min: 5, max: 5 }]);
  });
});

describe("public/geo/provinces.json", () => {
  const file = JSON.parse(readFileSync("public/geo/provinces.json", "utf8")) as {
    width: number;
    height: number;
    attribution: string;
    license: string;
    land: string;
    neighbors: string;
    provinces: { code: string; name: string; cx: number; cy: number; d: string }[];
  };
  const pathData = /^(M[-\d.,L]+Z)+$/;

  it("matches the placeholder size of the map component", () => {
    expect({ width: file.width, height: file.height }).toEqual(MAP_VIEW);
  });

  it("names the OpenStreetMap source and license", () => {
    expect(file.attribution).toContain("OpenStreetMap");
    expect(file.license).toContain("ODbL");
  });

  it("has every BPS province once, in code order, with valid path data", () => {
    expect(file.provinces.map((province) => province.code)).toEqual(
      PROVINCES.map((province) => province.code),
    );
    for (const province of file.provinces) {
      expect(province.d, province.name).toMatch(pathData);
      expect(province.cx).toBeGreaterThanOrEqual(0);
      expect(province.cx).toBeLessThanOrEqual(file.width);
      expect(province.cy).toBeGreaterThanOrEqual(0);
      expect(province.cy).toBeLessThanOrEqual(file.height);
    }
    expect(file.land).toMatch(pathData);
    expect(file.neighbors).toMatch(pathData);
  });

  it("maps every BPS province to one OSM relation", () => {
    expect(Object.keys(PROVINCE_OSM_RELATIONS).sort()).toEqual(
      PROVINCES.map((province) => province.code).sort(),
    );
    expect(new Set(Object.values(PROVINCE_OSM_RELATIONS)).size).toBe(PROVINCES.length);
  });
});
