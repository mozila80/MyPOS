"use server";

import type { RowDataPacket } from "mysql2";
import { cookies, headers } from "next/headers";
import {
  ADMIN_ERROR,
  hasAdminSession,
  revalidateAll,
} from "@/lib/action-helpers";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/session";
import type { ActionResult, UserInput, UserRole } from "@/lib/types";

const ROLES: UserRole[] = ["admin", "kasir"];

function parseInput(input: UserInput) {
  const username = String(input?.username ?? "")
    .trim()
    .toLowerCase();
  const name = String(input?.name ?? "").trim();
  const role = input?.role;
  const password = String(input?.password ?? "");
  if (!name) return { ok: false as const, error: "Nama wajib diisi." };
  if (name.length > 120) {
    return { ok: false as const, error: "Nama maksimal 120 karakter." };
  }
  if (!username) return { ok: false as const, error: "Username wajib diisi." };
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    return {
      ok: false as const,
      error:
        "Username 3-60 karakter: huruf kecil, angka, titik, minus, atau garis bawah.",
    };
  }
  if (!ROLES.includes(role)) {
    return { ok: false as const, error: "Level user tidak valid." };
  }
  if (password && password.length < 6) {
    return { ok: false as const, error: "Password minimal 6 karakter." };
  }
  if (password.length > 200) {
    return { ok: false as const, error: "Password maksimal 200 karakter." };
  }
  return { ok: true as const, value: { username, name, role, password } };
}

async function countAdmins() {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS n FROM users WHERE role = 'admin'",
  );
  return Number(rows[0]?.n ?? 0);
}

export async function createUser(input: UserInput): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const parsed = parseInput(input);
  if (!parsed.ok) return parsed;
  const { username, name, role, password } = parsed.value;
  if (!password) {
    return { ok: false, error: "Password wajib diisi untuk user baru." };
  }
  try {
    await pool.execute(
      "INSERT INTO users (username, name, role, password_hash) VALUES (?, ?, ?, ?)",
      [username, name, role, hashPassword(password)],
    );
    revalidateAll();
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "ER_DUP_ENTRY") {
      return { ok: false, error: "Username sudah dipakai." };
    }
    console.error("createUser failed:", err);
    return {
      ok: false,
      error:
        "Gagal menyimpan user. Pastikan struktur database sudah sesuai db/schema.sql.",
    };
  }
}

export async function updateUser(
  id: number,
  input: UserInput,
): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return { ok: false, error: "User tidak valid." };
  }
  const parsed = parseInput(input);
  if (!parsed.ok) return parsed;
  const { username, name, role, password } = parsed.value;

  try {
    const [rows] = await pool.query<
      (RowDataPacket & { role: string; username: string; name: string })[]
    >("SELECT role, username, name FROM users WHERE id = ?", [userId]);
    const existing = rows[0];
    if (!existing) return { ok: false, error: "User tidak ditemukan." };

    const session = await getSession();
    if (existing.username === session?.u && role !== "admin") {
      return { ok: false, error: "Tidak bisa menurunkan level akun sendiri." };
    }
    if (existing.role === "admin" && role !== "admin") {
      if ((await countAdmins()) <= 1) {
        return { ok: false, error: "Harus ada minimal satu Administrator." };
      }
    }

    if (password) {
      await pool.execute(
        "UPDATE users SET username = ?, name = ?, role = ?, password_hash = ? WHERE id = ?",
        [username, name, role, hashPassword(password), userId],
      );
    } else {
      await pool.execute(
        "UPDATE users SET username = ?, name = ?, role = ? WHERE id = ?",
        [username, name, role, userId],
      );
    }
    // Nama kasir di transaksi dibaca dari tabel users lewat cashier_id,
    // jadi perubahan nama otomatis ikut. Perbarui layar pelanggan bila perlu.
    if (existing.name && existing.name !== name) {
      if (existing.username === session?.u) {
        const [displayRows] = await pool.query<
          (RowDataPacket & { payload: string })[]
        >("SELECT payload FROM display_state WHERE cashier_id = ?", [userId]);
        if (displayRows[0]?.payload) {
          try {
            const payload = JSON.parse(displayRows[0].payload) as Record<
              string,
              unknown
            >;
            if (payload.cashierName === existing.name) {
              payload.cashierName = name;
              await pool.execute(
                "UPDATE display_state SET payload = ? WHERE cashier_id = ?",
                [JSON.stringify(payload), userId],
              );
            }
          } catch {
            // Abaikan payload layar pelanggan yang rusak.
          }
        }
      }
    }
    // Perbarui sesi yang sedang login jika mengubah akun sendiri.
    if (session && existing.username === session.u) {
      const cookieStore = await cookies();
      const requestHeaders = await headers();
      const secure = requestHeaders.get("x-forwarded-proto") === "https";
      cookieStore.set(
        SESSION_COOKIE,
        createSessionToken(username, name, role),
        {
          httpOnly: true,
          sameSite: "lax",
          secure,
          path: "/",
          maxAge: SESSION_MAX_AGE,
        },
      );
    }
    revalidateAll();
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "ER_DUP_ENTRY") {
      return { ok: false, error: "Username sudah dipakai." };
    }
    console.error("updateUser failed:", err);
    return { ok: false, error: "Gagal memperbarui user. Coba lagi." };
  }
}

export async function deleteUser(id: number): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return { ok: false, error: "User tidak valid." };
  }
  try {
    const [rows] = await pool.query<
      (RowDataPacket & { role: string; username: string })[]
    >("SELECT role, username FROM users WHERE id = ?", [userId]);
    const existing = rows[0];
    if (!existing) return { ok: false, error: "User tidak ditemukan." };
    const session = await getSession();
    if (existing.username === session?.u) {
      return { ok: false, error: "Tidak bisa menghapus akun sendiri." };
    }
    if (existing.role === "admin" && (await countAdmins()) <= 1) {
      return { ok: false, error: "Harus ada minimal satu Administrator." };
    }
    await pool.execute("DELETE FROM users WHERE id = ?", [userId]);
    revalidateAll();
    return { ok: true };
  } catch (err) {
    console.error("deleteUser failed:", err);
    return { ok: false, error: "Gagal menghapus user. Coba lagi." };
  }
}
