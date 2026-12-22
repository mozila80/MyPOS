"use server";

import { randomBytes } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { revalidateAll, SESSION_ERROR } from "@/lib/action-helpers";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { calcPaymentFee, normalizeFeeType, sanitizeFeeValue } from "@/lib/fees";
import { getSaleDetail } from "@/lib/queries";
import type {
  ActionResult,
  CreatedSale,
  CreateSaleInput,
  SaleDetail,
} from "@/lib/types";

type ProductRow = RowDataPacket & {
  id: number;
  name: string;
  price: number;
  stock: number;
};

export async function fetchSaleDetail(
  id: number,
): Promise<ActionResult<SaleDetail>> {
  const session = await getSession();
  if (!session) return { ok: false, error: SESSION_ERROR };
  const saleId = Number(id);
  if (!Number.isInteger(saleId) || saleId <= 0) {
    return { ok: false, error: "Transaksi tidak ditemukan." };
  }
  const sale = await getSaleDetail(saleId);
  if (!sale) return { ok: false, error: "Transaksi tidak ditemukan." };
  return { ok: true, data: sale };
}

export async function createSale(
  input: CreateSaleInput,
): Promise<ActionResult<CreatedSale>> {
  const session = await getSession();
  if (!session) return { ok: false, error: SESSION_ERROR };
  const methodId = Number(input?.paymentMethod);
  if (!Number.isInteger(methodId) || methodId <= 0) {
    return { ok: false, error: "Metode pembayaran tidak valid." };
  }

  // Merge duplicate product rows and keep only valid quantities.
  const qtyByProduct = new Map<number, number>();
  for (const item of input.items ?? []) {
    const productId = Number(item.productId);
    const qty = Math.trunc(Number(item.qty));
    if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty <= 0) {
      return { ok: false, error: "Keranjang berisi item yang tidak valid." };
    }
    qtyByProduct.set(productId, (qtyByProduct.get(productId) ?? 0) + qty);
  }
  if (qtyByProduct.size === 0) {
    return { ok: false, error: "Keranjang masih kosong." };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [userRows] = await conn.query<RowDataPacket[]>(
      "SELECT id, name FROM users WHERE username = ? LIMIT 1",
      [session.u],
    );
    const userRow = userRows[0] as
      | { id?: number | string; name?: string }
      | undefined;
    const cashierId = userRow?.id ? Number(userRow.id) : null;
    const cashierName = userRow?.name || session.n;

    const [taxRows] = await conn.query<RowDataPacket[]>(
      "SELECT tax_rate FROM settings WHERE id = 1",
    );
    const taxRate = Number(
      (taxRows[0] as { tax_rate?: number | string } | undefined)?.tax_rate ?? 0,
    );
    const [methodRows] = await conn.query<RowDataPacket[]>(
      `SELECT id, name, fee_type, fee_value, is_cash, is_active
       FROM payment_methods WHERE id = ?`,
      [methodId],
    );
    const methodRow = methodRows[0] as
      | {
          name?: string;
          fee_type?: string | null;
          fee_value?: number | string | null;
          is_cash?: number | string;
          is_active?: number | string;
        }
      | undefined;
    if (!methodRow?.name || !Number(methodRow.is_active)) {
      await conn.rollback();
      return { ok: false, error: "Metode pembayaran tidak ditemukan." };
    }
    const methodName = methodRow.name;
    const isCash = Boolean(Number(methodRow.is_cash));
    const feeType = normalizeFeeType(methodRow.fee_type);
    const feeValue = sanitizeFeeValue(feeType, methodRow.fee_value);

    const ids = [...qtyByProduct.keys()];
    const placeholders = ids.map(() => "?").join(", ");
    const [rows] = await conn.query<ProductRow[]>(
      `SELECT id, name, price, stock FROM products WHERE id IN (${placeholders}) FOR UPDATE`,
      ids,
    );
    const products = new Map(rows.map((r) => [Number(r.id), r]));

    const lines: {
      productId: number;
      name: string;
      price: number;
      qty: number;
      lineTotal: number;
    }[] = [];
    let subtotal = 0;

    for (const [productId, qty] of qtyByProduct) {
      const product = products.get(productId);
      if (!product) {
        await conn.rollback();
        return { ok: false, error: "Ada produk yang sudah tidak tersedia." };
      }
      if (qty > Number(product.stock)) {
        await conn.rollback();
        return {
          ok: false,
          error: `Stok "${product.name}" tidak cukup (tersisa ${product.stock}).`,
        };
      }
      const price = Number(product.price);
      const lineTotal = price * qty;
      subtotal += lineTotal;
      lines.push({ productId, name: product.name, price, qty, lineTotal });
    }

    const taxAmount = Math.round((subtotal * taxRate) / 100);
    const paymentFee = calcPaymentFee(subtotal + taxAmount, {
      type: feeType,
      value: feeValue,
    });
    const total = subtotal + taxAmount + paymentFee;

    let paid: number;
    if (isCash) {
      paid = Math.round(Number(input.paid));
      if (!Number.isFinite(paid) || paid < total) {
        await conn.rollback();
        return { ok: false, error: "Uang yang dibayarkan kurang dari total." };
      }
    } else {
      paid = total;
    }
    const change = paid - total;

    // Insert with a temporary unique invoice number, then replace it with one
    // based on the auto-increment id.
    const [insert] = await conn.execute<ResultSetHeader>(
      `INSERT INTO sales (invoice_no, subtotal, discount, tax_rate, tax_amount,
                          payment_fee_type, payment_fee_value, payment_fee,
                          total, paid, change_amount, payment_method, cashier_name, cashier_id)
       VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      // Temporary number fits invoice_no VARCHAR(30); replaced right after insert.
      [
        `TMP-${randomBytes(12).toString("hex")}`,
        subtotal,
        taxRate,
        taxAmount,
        feeType,
        feeValue,
        paymentFee,
        total,
        paid,
        change,
        methodName,
        cashierName,
        cashierId,
      ],
    );
    const saleId = Number(insert.insertId);

    const now = new Date();
    const ymd = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .format(now)
      .replaceAll("-", "");
    const invoiceNo = `INV-${ymd}-${String(saleId).padStart(4, "0")}`;
    await conn.execute("UPDATE sales SET invoice_no = ? WHERE id = ?", [
      invoiceNo,
      saleId,
    ]);

    if (lines.length > 0) {
      // Satu INSERT untuk semua item dan satu UPDATE untuk semua stok.
      const itemPlaceholders = lines
        .map(() => "(?, ?, ?, ?, ?, ?)")
        .join(", ");
      await conn.execute(
        `INSERT INTO sale_items (sale_id, product_id, product_name, price, qty, line_total)
         VALUES ${itemPlaceholders}`,
        lines.flatMap((line) => [
          saleId,
          line.productId,
          line.name,
          line.price,
          line.qty,
          line.lineTotal,
        ]),
      );
      const caseSql = lines.map(() => "WHEN ? THEN ?").join(" ");
      const idPlaceholders = lines.map(() => "?").join(", ");
      await conn.execute(
        `UPDATE products
         SET stock = stock - CASE id ${caseSql} END
         WHERE id IN (${idPlaceholders})`,
        [
          ...lines.flatMap((line) => [line.productId, line.qty]),
          ...lines.map((line) => line.productId),
        ],
      );
    }

    await conn.commit();
    revalidateAll();
    return {
      ok: true,
      data: {
        id: saleId,
        invoiceNo,
        subtotal,
        taxRate,
        taxAmount,
        paymentFeeType: feeType,
        paymentFeeValue: feeValue,
        paymentFee,
        total,
        paid,
        change,
        paymentMethod: methodName,
        cashierName,
        createdAt: now.toISOString(),
      },
    };
  } catch (err) {
    await conn.rollback().catch(() => {});
    console.error("createSale failed:", err);
    return { ok: false, error: "Gagal menyimpan transaksi. Coba lagi." };
  } finally {
    conn.release();
  }
}
