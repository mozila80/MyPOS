import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export async function getSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export async function isAdmin() {
  const session = await getSession();
  return session?.r === "admin";
}

export async function requireAdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.r !== "admin") redirect("/");
  return session;
}
