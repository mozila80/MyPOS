"use server";

import type { RowDataPacket } from "mysql2";
import {
  ADMIN_ERROR,
  hasAdminSession,
  revalidateAll,
} from "@/lib/action-helpers";
import { pool } from "@/lib/db";
import type { ActionResult, CategoryInput } from "@/lib/types";

const DEFAULT_CATEGORY = "Umum";

type CategoryRow = RowDataPacket & { name?: string };
type CountRow = RowDataPacket & { n?: number | string };

function parseCategoryName(
  input: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const name = String(input ?? "").trim();
  if (!name) return { ok: false, error: "Nama Kategori wajib diisi." };
  if (name.length > 60) {
    return { ok: false, error: "Nama Kategori maksimal 60 karakter." };
  }
  return { ok: true, value: name };
}

function isDuplicateEntry(err: unknown) {
  return (err as { code?: string })?.code === "ER_DUP_ENTRY";
}

export async function createCategory(
  input: CategoryInput,
): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const parsed = parseCategoryName(input?.name);
  if (!parsed.ok) return parsed;
  try {
    await pool.execute("INSERT INTO categories (name) VALUES (?)", [
      parsed.value,
    ]);
    revalidateAll();
    return { ok: true };
  } catch (err) {
    if (isDuplicateEntry(err)) {
      return { ok: false, error: `Kategori "${parsed.value}" sudah ada.` };
    }
    console.error("createCategory failed:", err);
    return { ok: false, error: "Gagal menyimpan kategori." };
  }
}

export async function renameCategory(
  id: number,
  input: CategoryInput,
): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return { ok: false, error: "Kategori tidak ditemukan." };
  }
  const parsed = parseCategoryName(input?.name);
  if (!parsed.ok) return parsed;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<CategoryRow[]>(
      "SELECT name FROM categories WHERE id = ? FOR UPDATE",
      [categoryId],
    );
    const current = rows[0];
    if (!current?.name) {
      await conn.rollback();
      return { ok: false, error: "Kategori tidak ditemukan." };
    }
    if (current.name !== parsed.value) {
      await conn.execute("UPDATE categories SET name = ? WHERE id = ?", [
        parsed.value,
        categoryId,
      ]);
      await conn.execute(
        "UPDATE products SET category = ? WHERE category = ?",
        [parsed.value, current.name],
      );
    }
    await conn.commit();
    revalidateAll();
    return { ok: true };
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (isDuplicateEntry(err)) {
      return { ok: false, error: `Kategori "${parsed.value}" sudah ada.` };
    }
    console.error("renameCategory failed:", err);
    return { ok: false, error: "Gagal mengubah kategori." };
  } finally {
    conn.release();
  }
}

export async function deleteCategory(id: number): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return { ok: false, error: "Kategori tidak ditemukan." };
  }
  try {
    const [rows] = await pool.query<CategoryRow[]>(
      "SELECT name FROM categories WHERE id = ?",
      [categoryId],
    );
    const current = rows[0];
    if (!current?.name) {
      return { ok: false, error: "Kategori tidak ditemukan." };
    }
    if (current.name === DEFAULT_CATEGORY) {
      return {
        ok: false,
        error: `Kategori ${DEFAULT_CATEGORY} tidak bisa dihapus.`,
      };
    }
    const [countRows] = await pool.query<CountRow[]>(
      "SELECT COUNT(*) AS n FROM products WHERE category = ?",
      [current.name],
    );
    const used = Number(countRows[0]?.n ?? 0);
    if (used > 0) {
      return {
        ok: false,
        error: `Kategori "${current.name}" masih dipakai oleh ${used} produk.`,
      };
    }
    await pool.execute("DELETE FROM categories WHERE id = ?", [categoryId]);
    revalidateAll();
    return { ok: true };
  } catch (err) {
    console.error("deleteCategory failed:", err);
    return { ok: false, error: "Gagal menghapus kategori." };
  }
}
