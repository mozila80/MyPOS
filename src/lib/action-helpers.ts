import { revalidatePath } from "next/cache";
import { getSession } from "./auth";

export const SESSION_ERROR = "Sesi berakhir. Silakan masuk lagi.";
export const ADMIN_ERROR =
  "Akses ditolak. Hanya Administrator yang bisa melakukan ini.";

export async function hasSession() {
  return Boolean(await getSession());
}

export async function hasAdminSession() {
  const session = await getSession();
  return session?.r === "admin";
}

export function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/categories");
  revalidatePath("/transactions");
  revalidatePath("/reports");
  revalidatePath("/settings");
  revalidatePath("/users");
}
