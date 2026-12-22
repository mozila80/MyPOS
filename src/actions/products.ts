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
  const costPrice = Number(input?.costPrice ?? 0);
  const price = Number(input?.price);
  const stock = Number(input?.stock);
  const expiredRaw = input?.expiredAt;
  let expiredAt: string | null = null;
  if (
    expiredRaw !== null &&
    expiredRaw !== undefined &&
    String(expiredRaw).trim() !== ""
  ) {
    const value = String(expiredRaw).trim();
    const date = new Date(`${value}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      return { ok: false, error: "Tanggal kadaluarsa tidak valid." };
    }
    expiredAt = value;
  }

  if (!sku) return { ok: false, error: "SKU wajib diisi." };
  if (sku.length > 60) return { ok: false, error: "SKU maksimal 60 karakter." };
  if (!name) return { ok: false, error: "Nama Produk wajib diisi." };
  if (name.length > 120)
    return { ok: false, error: "Nama Produk maksimal 120 karakter." };
  if (category.length > 60)
    return { ok: false, error: "Kategori maksimal 60 karakter." };
  if (!Number.isFinite(costPrice) || costPrice < 0) {
    return { ok: false, error: "Harga Beli harus berupa angka 0 atau lebih." };
  }
  if (costPrice > 999_999_999) {
    return { ok: false, error: "Harga Beli terlalu besar." };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { ok: false, error: "Harga Jual harus berupa angka 0 atau lebih." };
  }
  if (price > 999_999_999) {
    return { ok: false, error: "Harga Jual terlalu besar." };
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
    return {
      ok: false,
      error: "Stok harus berupa bilangan bulat 0 atau lebih.",
    };
  }
  return {
    ok: true,
    value: {
      sku,
      name,
      category,
      costPrice: Math.round(costPrice),
      price: Math.round(price),
      stock,
      expiredAt,
    },
  };
}

export async function createProduct(
  input: ProductInput,
): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const parsed = parseProduct(input);
  if (!parsed.ok) return parsed;
  try {
    const { sku, name, category, costPrice, price, stock, expiredAt } =
      parsed.value;
    if (await skuTaken(sku)) {
      return { ok: false, error: `SKU "${sku}" sudah dipakai produk lain.` };
    }
    await pool.execute(
      "INSERT INTO products (sku, name, category, cost_price, price, stock, expired_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [sku, name, category, costPrice, price, stock, expiredAt],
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
    const { sku, name, category, costPrice, price, stock, expiredAt } =
      parsed.value;
    if (await skuTaken(sku, productId)) {
      return { ok: false, error: `SKU "${sku}" sudah dipakai produk lain.` };
    }
    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE products SET sku = ?, name = ?, category = ?, cost_price = ?, price = ?, stock = ?, expired_at = ? WHERE id = ?",
      [sku, name, category, costPrice, price, stock, expiredAt, productId],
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
