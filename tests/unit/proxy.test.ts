import { describe, expect, it } from "vitest";
import { isUnknownDetailPath } from "@/proxy";

describe("isUnknownDetailPath", () => {
  it("accepts known theme slugs and province codes", () => {
    expect(isUnknownDetailPath("/tema/pasar-kerja")).toBe(false);
    expect(isUnknownDetailPath("/provinsi/3200")).toBe(false);
    expect(isUnknownDetailPath("/provinsi/9500")).toBe(false);
  });

  it("flags unknown theme slugs and province codes", () => {
    expect(isUnknownDetailPath("/tema/tidak-ada")).toBe(true);
    expect(isUnknownDetailPath("/provinsi/0000")).toBe(true);
    // The national code has no profile page.
    expect(isUnknownDetailPath("/provinsi/9999")).toBe(true);
  });

  it("flags malformed percent-encoding instead of throwing", () => {
    expect(isUnknownDetailPath("/tema/%E0%A4%A")).toBe(true);
  });

  it("ignores the index pages", () => {
    expect(isUnknownDetailPath("/provinsi")).toBe(false);
    expect(isUnknownDetailPath("/dashboard")).toBe(false);
  });
});
