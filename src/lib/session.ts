import { createHmac, timingSafeEqual } from "node:crypto";
import type { UserRole } from "./types";

export const SESSION_COOKIE = "pos_session";
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

export type SessionPayload = {
  u: string;
  n: string;
  r: UserRole;
  exp: number;
};

function secret() {
  return (
    process.env.SESSION_SECRET ||
    `pos-session:${process.env.ADMIN_PASSWORD ?? ""}`
  );
}

function sign(data: string) {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function createSessionToken(
  username: string,
  name: string,
  role: UserRole,
) {
  const payload: SessionPayload = {
    u: username,
    n: name,
    r: role,
    exp: Date.now() + SESSION_MAX_AGE * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(
  token: string | undefined,
  now = Date.now(),
): SessionPayload | null {
  if (!token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  if (!safeEqual(sig, sign(body))) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;
    if (typeof payload.u !== "string" || typeof payload.exp !== "number") {
      return null;
    }
    if (payload.exp <= now) return null;
    const role: UserRole = payload.r === "kasir" ? "kasir" : "admin";
    return {
      u: payload.u,
      n: typeof payload.n === "string" && payload.n ? payload.n : payload.u,
      r: role,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
