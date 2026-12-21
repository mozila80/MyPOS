import { NextResponse, type NextRequest } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/session";
import { authenticateUser } from "@/lib/users";

function safeNext(value: string) {
  if (!value || !/^\/(?!\/)[^\s\\]*$/.test(value)) return "/";
  if (
    value === "/login" ||
    value.startsWith("/login?") ||
    value.startsWith("/api/")
  ) {
    return "/";
  }
  return value;
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? ""));
  const base = request.nextUrl;
  const secure =
    base.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const user = await authenticateUser(username, password);
  if (!user) {
    const failUrl = new URL("/login", base);
    failUrl.searchParams.set("error", "1");
    if (next !== "/") failUrl.searchParams.set("next", next);
    return NextResponse.redirect(failUrl, { status: 303 });
  }

  const response = NextResponse.redirect(new URL(next, base), { status: 303 });
  response.cookies.set(
    SESSION_COOKIE,
    createSessionToken(user.username, user.name, user.role),
    {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: SESSION_MAX_AGE,
    },
  );
  return response;
}
