"use server";

import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { BRANDING_FILES } from "@/lib/branding";
import {
  ADMIN_ERROR,
  hasAdminSession,
  revalidateAll,
} from "@/lib/action-helpers";
import { pool } from "@/lib/db";
import { normalizeFeeType, sanitizeFeeValue } from "@/lib/fees";
import { normalizeReceiptOrder } from "@/lib/receipt";
import type { ActionResult, SettingsInput } from "@/lib/types";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function parseImage(
  dataUrl: string,
  label: string,
):
  | { ok: true; value: { type: string; data: Buffer } }
  | { ok: false; error: string } {
  const match = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl,
  );
  if (!match) {
    return { ok: false, error: `${label} harus berupa file gambar.` };
  }
  const rawType = match[1].toLowerCase();
  if (rawType !== "image/png") {
    return { ok: false, error: `${label} harus berformat PNG.` };
  }
  const data = Buffer.from(match[2], "base64");
  if (data.length === 0) {
    return { ok: false, error: `${label} kosong.` };
  }
  if (data.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: `${label} maksimal 3 MB.` };
  }
  if (
    data.length < PNG_SIGNATURE.length ||
    !PNG_SIGNATURE.every((byte, index) => data[index] === byte)
  ) {
    return { ok: false, error: `${label} harus berformat PNG.` };
  }
  return { ok: true, value: { type: "image/png", data } };
}

type ParsedMethod = {
  id: number | null;
  name: string;
  feeType: ReturnType<typeof normalizeFeeType>;
  feeValue: number;
  isCash: boolean;
  isActive: boolean;
  sortOrder: number;
};

function parsePaymentMethods(
  input: SettingsInput["paymentMethods"],
): { ok: true; methods: ParsedMethod[] } | { ok: false; error: string } {
  const rawList = Array.isArray(input) ? input : [];
  if (rawList.length === 0) {
    return { ok: false, error: "Minimal satu metode pembayaran harus ada." };
  }
  const seenNames = new Set<string>();
  let cashCount = 0;
  const methods: ParsedMethod[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const raw = rawList[i];
    const name = String(raw?.name ?? "").trim();
    if (!name) {
      return {
        ok: false,
        error: `Nama metode pembayaran baris ${i + 1} wajib diisi.`,
      };
    }
    if (name.length > 60) {
      return {
        ok: false,
        error: `Nama metode "${name}" maksimal 60 karakter.`,
      };
    }
    const key = name.toLowerCase();
    if (seenNames.has(key)) {
      return { ok: false, error: `Nama metode "${name}" dipakai dua kali.` };
    }
    seenNames.add(key);

    const feeType = normalizeFeeType(raw?.feeType);
    const feeValue = sanitizeFeeValue(feeType, raw?.feeValue);
    const isCash = Boolean(raw?.isCash);
    const isActive = raw?.isActive === undefined ? true : Boolean(raw.isActive);
    if (isCash) cashCount++;
    if (cashCount > 1) {
      return {
        ok: false,
        error: "Hanya satu metode pembayaran yang bisa ditandai Tunai.",
      };
    }
    const idRaw = Number(raw?.id);
    const id = Number.isInteger(idRaw) && idRaw > 0 ? idRaw : null;
    methods.push({
      id,
      name,
      feeType,
      feeValue,
      isCash,
      isActive,
      sortOrder: i + 1,
    });
  }

  return { ok: true, methods };
}

export async function updateSettings(
  input: SettingsInput,
): Promise<ActionResult> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };

  const name = String(input?.name ?? "").trim();
  const description = String(input?.description ?? "").trim();
  const address = String(input?.address ?? "").trim();
  const phone = String(input?.phone ?? "").trim();
  const npwp = String(input?.npwp ?? "").trim();
  if (!name) return { ok: false, error: "Nama Toko wajib diisi." };
  if (name.length > 120) {
    return { ok: false, error: "Nama Toko maksimal 120 karakter." };
  }
  if (description.length > 255) {
    return { ok: false, error: "Deskripsi maksimal 255 karakter." };
  }
  if (address.length > 255) {
    return { ok: false, error: "Alamat maksimal 255 karakter." };
  }
  if (phone.length > 40) {
    return { ok: false, error: "Nomor Telepon maksimal 40 karakter." };
  }
  if (phone && !/^[0-9+\-\s().]+$/.test(phone)) {
    return {
      ok: false,
      error: "Nomor Telepon hanya boleh berisi angka dan simbol + - ( ) .",
    };
  }
  if (npwp.length > 40) {
    return { ok: false, error: "Nomor NPWP maksimal 40 karakter." };
  }
  if (npwp && !/^[0-9.\-\s]+$/.test(npwp)) {
    return {
      ok: false,
      error: "Nomor NPWP hanya boleh berisi angka dan simbol . -",
    };
  }

  const taxRateRaw = Number(input?.taxRate ?? 0);
  if (!Number.isFinite(taxRateRaw) || taxRateRaw < 0 || taxRateRaw > 100) {
    return { ok: false, error: "Pajak harus berupa angka 0 sampai 100." };
  }
  const taxRate = Math.round(taxRateRaw * 100) / 100;

  const parsedMethods = parsePaymentMethods(input?.paymentMethods);
  if (!parsedMethods.ok) return parsedMethods;
  const methods = parsedMethods.methods;

  const receiptHeader = String(input?.receiptHeader ?? "").trim();
  const receiptFooter = String(input?.receiptFooter ?? "").trim();
  const receiptShowName = Boolean(input?.receiptShowName ?? true);
  const receiptShowDescription = Boolean(
    input?.receiptShowDescription ?? false,
  );
  const receiptShowAddress = Boolean(input?.receiptShowAddress ?? true);
  const receiptShowPhone = Boolean(input?.receiptShowPhone ?? true);
  const receiptShowNpwp = Boolean(input?.receiptShowNpwp ?? true);
  const receiptShowHeader = Boolean(input?.receiptShowHeader ?? true);
  const receiptShowFooter = Boolean(input?.receiptShowFooter ?? true);
  const receiptShowLogo = Boolean(input?.receiptShowLogo ?? true);
  const receiptOrder = normalizeReceiptOrder(input?.receiptOrder).join(",");
  if (receiptHeader.length > 200) {
    return { ok: false, error: "Teks header resi maksimal 200 karakter." };
  }
  if (receiptFooter.length > 200) {
    return { ok: false, error: "Teks footer resi maksimal 200 karakter." };
  }

  const sets = [
    "site_name = ?",
    "site_description = ?",
    "address = ?",
    "phone = ?",
    "npwp = ?",
    "tax_rate = ?",
    "receipt_header = ?",
    "receipt_footer = ?",
    "receipt_show_name = ?",
    "receipt_show_description = ?",
    "receipt_show_address = ?",
    "receipt_show_phone = ?",
    "receipt_show_npwp = ?",
    "receipt_show_header = ?",
    "receipt_show_footer = ?",
    "receipt_show_logo = ?",
    "receipt_order = ?",
  ];
  const params: (string | Buffer | number)[] = [
    name,
    description,
    address,
    phone,
    npwp,
    taxRate,
    receiptHeader,
    receiptFooter,
    receiptShowName ? 1 : 0,
    receiptShowDescription ? 1 : 0,
    receiptShowAddress ? 1 : 0,
    receiptShowPhone ? 1 : 0,
    receiptShowNpwp ? 1 : 0,
    receiptShowHeader ? 1 : 0,
    receiptShowFooter ? 1 : 0,
    receiptShowLogo ? 1 : 0,
    receiptOrder,
  ];

  const assetsDir = join(process.cwd(), "public", "assets");
  const images = [
    {
      column: "favicon",
      kind: "favicon" as const,
      value: input.favicon,
      label: "Favicon",
    },
    { column: "icon", kind: "icon" as const, value: input.icon, label: "Logo" },
  ];
  try {
    for (const image of images) {
      if (image.value === undefined) continue;
      const filePath = join(assetsDir, BRANDING_FILES[image.kind]);
      if (image.value === null) {
        await rm(filePath, { force: true });
        sets.push(`${image.column} = NULL`, `${image.column}_type = NULL`);
        continue;
      }
      const parsed = parseImage(String(image.value), image.label);
      if (!parsed.ok) return parsed;
      await mkdir(assetsDir, { recursive: true });
      await writeFile(filePath, parsed.value.data);
      sets.push(`${image.column} = ?`, `${image.column}_type = ?`);
      params.push(Buffer.alloc(0), parsed.value.type);
    }
  } catch (err) {
    console.error("updateSettings image write failed:", err);
    return {
      ok: false,
      error: "Gagal menyimpan gambar ke folder public/assets.",
    };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM payment_methods FOR UPDATE",
    );
    const existingIds = new Set(existingRows.map((r) => Number(r.id)));
    const keepIds: number[] = [];
    for (const method of methods) {
      if (method.id !== null) {
        if (!existingIds.has(method.id)) {
          await conn.rollback();
          return { ok: false, error: "Metode pembayaran tidak ditemukan." };
        }
        keepIds.push(method.id);
      }
    }

    if (keepIds.length > 0) {
      const placeholders = keepIds.map(() => "?").join(", ");
      await conn.query(
        `DELETE FROM payment_methods WHERE id NOT IN (${placeholders})`,
        keepIds,
      );
    } else {
      await conn.query("DELETE FROM payment_methods");
    }

    for (const method of methods) {
      if (method.id !== null) {
        await conn.execute(
          `UPDATE payment_methods
           SET name = ?, fee_type = ?, fee_value = ?, is_cash = ?, is_active = ?, sort_order = ?
           WHERE id = ?`,
          [
            method.name,
            method.feeType,
            method.feeValue,
            method.isCash ? 1 : 0,
            method.isActive ? 1 : 0,
            method.sortOrder,
            method.id,
          ],
        );
      } else {
        await conn.execute<ResultSetHeader>(
          `INSERT INTO payment_methods
             (code, name, fee_type, fee_value, is_cash, is_active, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            `pm_${randomBytes(6).toString("hex")}`,
            method.name,
            method.feeType,
            method.feeValue,
            method.isCash ? 1 : 0,
            method.isActive ? 1 : 0,
            method.sortOrder,
          ],
        );
      }
    }

    await conn.execute(
      "INSERT IGNORE INTO settings (id, site_name, site_description, address, phone) VALUES (1, ?, ?, ?, ?)",
      [name, description, address, phone],
    );
    await conn.execute(
      `UPDATE settings SET ${sets.join(", ")} WHERE id = 1`,
      params,
    );
    await conn.commit();
    revalidateAll();
    return { ok: true };
  } catch (err) {
    await conn.rollback().catch(() => {});
    console.error("updateSettings failed:", err);
    return {
      ok: false,
      error:
        "Gagal menyimpan pengaturan. Pastikan struktur database sudah sesuai db/schema.sql.",
    };
  } finally {
    conn.release();
  }
}
