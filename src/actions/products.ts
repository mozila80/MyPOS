"use server";

import type { ResultSetHeader, RowDataPacket } from "mysql2";
import {
  ADMIN_ERROR,
  hasAdminSession,
  revalidateAll,
} from "@/lib/action-helpers";
import { pool } from "@/lib/db";
import type { ActionResult, ProductInput } from "@/lib/types";

async function skuTaken(sku: string, excludeId?: number): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    excludeId
      ? "SELECT id FROM products WHERE sku = ? AND id <> ? LIMIT 1"
      : "SELECT id FROM products WHERE sku = ? LIMIT 1",
    excludeId ? [sku, excludeId] : [sku],
  );
  return rows.length > 0;
}

function isDuplicateSkuError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "ER_DUP_ENTRY"
  );
}

function parseProduct(
  input: ProductInput,
): { ok: true; value: ProductInput } | { ok: false; error: string } {
  const sku = String(input?.sku ?? "").trim();
  const name = String(input?.name ?? "").trim();
  const category = String(input?.category ?? "").trim() || "Umum";
  const price = Number(input?.price);
  const stock = Number(input?.stock);

  if (!sku) return { ok: false, error: "SKU wajib diisi." };
  if (sku.length > 60) return { ok: false, error: "SKU maksimal 60 karakter." };
  if (!name) return { ok: false, error: "Nama Produk wajib diisi." };
  if (name.length > 120)
    return { ok: false, error: "Nama Produk maksimal 120 karakter." };
  if (category.length > 60)
    return { ok: false, error: "Kategori maksimal 60 karakter." };
  if (!Number.isFinite(price) || price < 0) {
    return { ok: false, error: "Harga harus berupa angka 0 atau lebih." };
  }
  if (price > 999_999_999) return { ok: false, error: "Harga terlalu besar." };
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
    return {
      ok: false,
      error: "Stok harus berupa bilangan bulat 0 atau lebih.",
    };
  }
  return {
    ok: true,
    value: { sku, name, category, price: Math.round(price), stock },
  };
}

export async function createProduct(
  input: ProductInput,
): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const parsed = parseProduct(input);
  if (!parsed.ok) return parsed;
  try {
    const { sku, name, category, price, stock } = parsed.value;
    if (await skuTaken(sku)) {
      return { ok: false, error: `SKU "${sku}" sudah dipakai produk lain.` };
    }
    await pool.execute(
      "INSERT INTO products (sku, name, category, price, stock) VALUES (?, ?, ?, ?, ?)",
      [sku, name, category, price, stock],
    );
    await pool.execute("INSERT IGNORE INTO categories (name) VALUES (?)", [
      category,
    ]);
    revalidateAll();
    return { ok: true };
  } catch (err) {
    if (isDuplicateSkuError(err)) {
      return { ok: false, error: "SKU sudah dipakai produk lain." };
    }
    console.error("createProduct failed:", err);
    return { ok: false, error: "Gagal menyimpan produk." };
  }
}

export async function updateProduct(
  id: number,
  input: ProductInput,
): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return { ok: false, error: "Produk tidak ditemukan." };
  }
  const parsed = parseProduct(input);
  if (!parsed.ok) return parsed;
  try {
    const { sku, name, category, price, stock } = parsed.value;
    if (await skuTaken(sku, productId)) {
      return { ok: false, error: `SKU "${sku}" sudah dipakai produk lain.` };
    }
    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE products SET sku = ?, name = ?, category = ?, price = ?, stock = ? WHERE id = ?",
      [sku, name, category, price, stock, productId],
    );
    if (result.affectedRows === 0) {
      return { ok: false, error: "Produk tidak ditemukan." };
    }
    await pool.execute("INSERT IGNORE INTO categories (name) VALUES (?)", [
      category,
    ]);
    revalidateAll();
    return { ok: true };
  } catch (err) {
    if (isDuplicateSkuError(err)) {
      return { ok: false, error: "SKU sudah dipakai produk lain." };
    }
    console.error("updateProduct failed:", err);
    return { ok: false, error: "Gagal mengubah produk." };
  }
}

export async function deleteProduct(id: number): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return { ok: false, error: "Produk tidak ditemukan." };
  }
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM products WHERE id = ?",
      [productId],
    );
    if (result.affectedRows === 0) {
      return { ok: false, error: "Produk tidak ditemukan." };
    }
    revalidateAll();
    return { ok: true };
  } catch (err) {
    console.error("deleteProduct failed:", err);
    return { ok: false, error: "Gagal menghapus produk." };
  }
}
