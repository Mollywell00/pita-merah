import { expect, test } from "@playwright/test";
import { SECURITY_HEADERS } from "../../next.config";

// Security headers (next.config.ts): on pages, a 404 page, and static files. Not browser-specific.

const PATHS = ["/", "/tema/pasar-kerja", "/provinsi/3200", "/halaman-yang-tidak-ada", "/geo/provinces.json"];

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Response headers; one project is enough");
});

test("every response sends the security headers and no X-Powered-By", async ({ request }) => {
  for (const path of PATHS) {
    const response = await request.get(path);
    const headers = response.headers();
    for (const { key, value } of SECURITY_HEADERS) {
      expect(headers[key.toLowerCase()], `${path} ${key}`).toBe(value);
    }
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});
