import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (pathname === "/login") {
    if (session) return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  // Customer-facing display is public (shown on a second screen).
  if (pathname === "/display") {
    return NextResponse.next();
  }

  if (!session) {
    // Server actions check the session themselves and return a clear error.
    if (request.method !== "GET" && request.method !== "HEAD") {
      return NextResponse.next();
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  const adminOnly = [
    "/products",
    "/categories",
    "/reports",
    "/settings",
    "/users",
  ];
  const needsAdmin = adminOnly.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  if (needsAdmin && session.r !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
