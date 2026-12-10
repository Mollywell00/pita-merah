// Real 404 status for unknown /tema/[slug] and /provinsi/[kode].
// The pages read their param inside <Suspense> (Instant Navigation), so a notFound() there runs
// after the 200 shell is sent. This check runs before rendering, so the status stays 404.

import { type NextRequest, NextResponse } from "next/server";
import { PROVINCES } from "@/etl/config/regions";
import { findTheme } from "@/lib/themes";

const NOT_FOUND_PATH = "/_tidak-ditemukan";

export const config = {
  matcher: ["/tema/:slug", "/provinsi/:kode"],
};

/** True when the path is /tema/{slug} or /provinsi/{kode} with a slug or code that does not exist. */
export function isUnknownDetailPath(pathname: string): boolean {
  const [, section, key] = pathname.split("/");
  if (key === undefined) return false;
  let value: string;
  try {
    value = decodeURIComponent(key);
  } catch {
    return true; // malformed percent-encoding: no slug or code can match it
  }
  if (section === "tema") return findTheme(value) === undefined;
  if (section === "provinsi") return !PROVINCES.some((province) => province.code === value);
  return false;
}

export function proxy(request: NextRequest) {
  if (!isUnknownDetailPath(request.nextUrl.pathname)) return NextResponse.next();
  // "_" folders are private in the App Router, so this path never matches a route:
  // Next.js renders app/not-found.tsx with a 404 status. The URL in the browser stays the same.
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
}
