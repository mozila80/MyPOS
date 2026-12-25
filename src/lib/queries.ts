import type { RowDataPacket } from "mysql2";
import { cache } from "react";
import { pool } from "./db";
import { normalizeFeeType, sanitizeFeeValue } from "./fees";
import { normalizeReceiptOrder } from "./receipt";
import {
  DEFAULT_SETTINGS,
  type Category,
  type PaymentMethod,
  type Product,
  type AnnualReport,
  type ReportDay,
  type ReportMonth,
  type ReportProduct,
  type ReportSummary,
  type SaleDetail,
  type SaleItem,
  type SaleSummary,
  type SalesReport,
  type SiteSettings,
  type TodayStats,
} from "./types";

type ProductRow = RowDataPacket &
  Omit<Product, "updatedAt"> & { updated_at: Date | string };
type SaleRow = RowDataPacket & SaleSummary;
type SaleDetailRow = RowDataPacket & Omit<SaleDetail, "items">;
type SaleItemRow = RowDataPacket & SaleItem;
type StatsRow = RowDataPacket & {
  count: number | string;
  total: number | string;
};
type SettingsRow = RowDataPacket & {
  site_name: string;
  site_description: string;
  address: string;
  phone: string;
  npwp: string;
  has_favicon: number | string;
  has_icon: number | string;
  tax_rate: number | string;
  receipt_header: string;
  receipt_footer: string;
  receipt_show_name: number | string;
  receipt_show_description: number | string;
  receipt_show_address: number | string;
  receipt_show_phone: number | string;
  receipt_show_npwp: number | string;
  receipt_show_header: number | string;
  receipt_show_footer: number | string;
  receipt_show_logo: number | string;
  receipt_order: string;
  updated_at: Date | string;
};
type ReportTotalsRow = RowDataPacket & {
  count: number | string;
  subtotal: number | string;
  tax: number | string;
  total: number | string;
  items_sold: number | string;
  cost: number | string;
};
type ReportDayRow = RowDataPacket & {
  date: string;
  count: number | string;
  subtotal: number | string;
  tax: number | string;
  total: number | string;
};
type ReportProductRow = RowDataPacket & {
  name: string;
  qty: number | string;
  total: number | string;
};
type ReportMonthRow = RowDataPacket & {
  month: number | string;
  count: number | string;
  subtotal: number | string;
  tax: number | string;
  total: number | string;
  items_sold: number | string;
  cost: number | string;
};
type ReportYearRow = RowDataPacket & { year: number | string };
type BrandingRow = RowDataPacket & {
  data: Buffer | null;
  type: string | null;
};
type CategoryRow = RowDataPacket & {
  id: number;
  name: string;
  product_count: number | string;
};
type PaymentMethodRow = RowDataPacket & {
  id: number;
  code: string;
  name: string;
  fee_type: string | null;
  fee_value: number | string | null;
  is_cash: number | string;
  is_active: number | string;
  sort_order: number | string;
};

// Rentang tanggal jadi batas created_at agar indeks idx_sales_created_at terpakai
// (DATE(created_at) BETWEEN ... membuat MySQL memindai seluruh tabel).
function dayRange(from: string, to: string): [string, string] {
  const end = new Date(`${to}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return [`${from} 00:00:00`, `${end.toISOString().slice(0, 10)} 00:00:00`];
}

// Ringkasan penjualan dan item (qty + modal) dalam satu query.
const TOTALS_SQL = `SELECT s.count, s.subtotal, s.tax, s.total, i.items_sold, i.cost
  FROM
    (SELECT COUNT(*) AS count, COALESCE(SUM(subtotal), 0) AS subtotal,
            COALESCE(SUM(tax_amount), 0) AS tax, COALESCE(SUM(total), 0) AS total
     FROM sales WHERE created_at >= ? AND created_at < ?) AS s,
    (SELECT COALESCE(SUM(si.qty), 0) AS items_sold,
            COALESCE(SUM(si.qty * COALESCE(p.cost_price, 0)), 0) AS cost
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     LEFT JOIN products p ON p.id = si.product_id
     WHERE s.created_at >= ? AND s.created_at < ?) AS i`;

// Ringkasan per bulan (penjualan + item + modal) dalam satu query.
const MONTHLY_SQL = `SELECT m.month, m.count, m.subtotal, m.tax, m.total,
         COALESCE(i.items_sold, 0) AS items_sold, COALESCE(i.cost, 0) AS cost
  FROM
    (SELECT MONTH(created_at) AS month, COUNT(*) AS count,
            COALESCE(SUM(subtotal), 0) AS subtotal,
            COALESCE(SUM(tax_amount), 0) AS tax,
            COALESCE(SUM(total), 0) AS total
     FROM sales WHERE created_at >= ? AND created_at < ?
     GROUP BY MONTH(created_at)) AS m
  LEFT JOIN
    (SELECT MONTH(s.created_at) AS month,
            COALESCE(SUM(si.qty), 0) AS items_sold,
            COALESCE(SUM(si.qty * COALESCE(p.cost_price, 0)), 0) AS cost
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     LEFT JOIN products p ON p.id = si.product_id
     WHERE s.created_at >= ? AND s.created_at < ?
     GROUP BY MONTH(s.created_at)) AS i ON i.month = m.month`;

const getPaymentMethods = cache(async function getPaymentMethods(): Promise<PaymentMethod[]> {
  try {
    const [rows] = await pool.query<PaymentMethodRow[]>(
      `SELECT id, code, name, fee_type, fee_value, is_cash, is_active, sort_order
       FROM payment_methods ORDER BY sort_order, id`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      code: r.code,
      name: r.name,
      feeType: normalizeFeeType(r.fee_type),
      feeValue: sanitizeFeeValue(normalizeFeeType(r.fee_type), r.fee_value),
      isCash: Boolean(Number(r.is_cash)),
      isActive: Boolean(Number(r.is_active)),
      sortOrder: Number(r.sort_order ?? 0),
    }));
  } catch (err) {
    console.error("getPaymentMethods failed:", err);
    return DEFAULT_SETTINGS.paymentMethods;
  }
});

export async function getProducts(): Promise<Product[]> {
  const [rows] = await pool.query<ProductRow[]>(
    "SELECT id, sku, name, category, cost_price, price, stock, DATE_FORMAT(expired_at, '%Y-%m-%d') AS expired_at, updated_at FROM products ORDER BY category, name",
  );
  return rows.map((r) => ({
    id: Number(r.id),
    sku: r.sku ?? "",
    name: r.name,
    category: r.category,
    costPrice: Number(r.cost_price),
    price: Number(r.price),
    stock: Number(r.stock),
    expiredAt: r.expired_at ?? null,
    updatedAt: new Date(r.updated_at),
  }));
}

export async function getTodayStats(): Promise<TodayStats> {
  const [rows] = await pool.query<StatsRow[]>(
    `SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total
     FROM sales
     WHERE created_at >= CURDATE() AND created_at < CURDATE() + INTERVAL 1 DAY`,
  );
  return {
    count: Number(rows[0]?.count ?? 0),
    total: Number(rows[0]?.total ?? 0),
  };
}

export async function getCategories(): Promise<Category[]> {
  const [rows] = await pool.query<CategoryRow[]>(
    `SELECT c.id, c.name,
            (SELECT COUNT(*) FROM products p WHERE p.category = c.name) AS product_count
     FROM categories c
     ORDER BY c.name`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    productCount: Number(r.product_count),
  }));
}

// Dibungkus cache() agar layout, metadata, dan halaman memakai hasil
// query yang sama dalam satu request (tidak query berulang).
export const getSettings = cache(async function getSettings(): Promise<SiteSettings> {
  try {
    const [rows, paymentMethods] = await Promise.all([
      pool.query<SettingsRow[]>(
        `SELECT site_name, site_description, address, phone, npwp,
                favicon IS NOT NULL AS has_favicon,
                icon IS NOT NULL AS has_icon,
                tax_rate,
                receipt_header, receipt_footer,
                receipt_show_name, receipt_show_description, receipt_show_address,
                receipt_show_phone, receipt_show_npwp, receipt_show_header,
                receipt_show_footer, receipt_show_logo, receipt_order, updated_at
         FROM settings WHERE id = 1`,
      ),
      getPaymentMethods(),
    ]);
    const row = rows[0][0];
    if (!row) return { ...DEFAULT_SETTINGS, paymentMethods };
    return {
      name: row.site_name || DEFAULT_SETTINGS.name,
      description: row.site_description ?? DEFAULT_SETTINGS.description,
      address: row.address ?? "",
      phone: row.phone ?? "",
      npwp: row.npwp ?? "",
      hasFavicon: Boolean(Number(row.has_favicon)),
      hasIcon: Boolean(Number(row.has_icon)),
      taxRate: Number(row.tax_rate ?? 0),
      paymentMethods,
      receiptHeader: row.receipt_header ?? "",
      receiptFooter: row.receipt_footer ?? DEFAULT_SETTINGS.receiptFooter,
      receiptShowName: Boolean(Number(row.receipt_show_name ?? 1)),
      receiptShowDescription: Boolean(
        Number(row.receipt_show_description ?? 0),
      ),
      receiptShowAddress: Boolean(Number(row.receipt_show_address ?? 1)),
      receiptShowPhone: Boolean(Number(row.receipt_show_phone ?? 1)),
      receiptShowNpwp: Boolean(Number(row.receipt_show_npwp ?? 1)),
      receiptShowHeader: Boolean(Number(row.receipt_show_header ?? 1)),
      receiptShowFooter: Boolean(Number(row.receipt_show_footer ?? 1)),
      receiptShowLogo: Boolean(Number(row.receipt_show_logo ?? 1)),
      receiptOrder: normalizeReceiptOrder(row.receipt_order),
      updatedAt: new Date(row.updated_at).getTime() || 0,
    };
  } catch (err) {
    console.error("getSettings failed:", err);
    return DEFAULT_SETTINGS;
  }
});

export async function getBrandingImage(
  kind: "favicon" | "icon",
): Promise<{ data: Buffer; type: string } | null> {
  try {
    const column = kind === "favicon" ? "favicon" : "icon";
    const [rows] = await pool.query<BrandingRow[]>(
      `SELECT ${column} AS data, ${column}_type AS type FROM settings WHERE id = 1`,
    );
    const row = rows[0];
    if (!row || !row.data || row.data.length === 0) return null;
    return {
      data: row.data,
      type: row.type || "application/octet-stream",
    };
  } catch (err) {
    console.error("getBrandingImage failed:", err);
    return null;
  }
}

export async function getUserName(username: string): Promise<string | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT name FROM users WHERE username = ? LIMIT 1",
    [username],
  );
  const name = rows[0]?.name;
  return typeof name === "string" && name ? name : null;
}

export async function getUserIdByUsername(
  username: string,
): Promise<number | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT id FROM users WHERE username = ? LIMIT 1",
    [username],
  );
  const id = Number(rows[0]?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function getSales(): Promise<SaleSummary[]> {
  const [rows] = await pool.query<SaleRow[]>(
    `SELECT s.id, s.invoice_no, s.subtotal, s.discount, s.tax_rate,
            s.tax_amount, s.payment_fee_type, s.payment_fee_value, s.payment_fee,
            s.total, s.paid, s.change_amount, s.payment_method,
            COALESCE(u.name, s.cashier_name) AS cashier_name,
            s.created_at,
            COUNT(si.id) AS item_count
     FROM sales s
     LEFT JOIN users u ON u.id = s.cashier_id
     LEFT JOIN sale_items si ON si.sale_id = s.id
     GROUP BY s.id
     ORDER BY s.id DESC
     LIMIT 200`,
  );
  return rows.map((r) => ({
    ...r,
    id: Number(r.id),
    subtotal: Number(r.subtotal),
    discount: Number(r.discount),
    tax_rate: Number(r.tax_rate),
    tax_amount: Number(r.tax_amount),
    payment_fee_type: normalizeFeeType(r.payment_fee_type),
    payment_fee_value: Number(r.payment_fee_value ?? 0),
    payment_fee: Number(r.payment_fee ?? 0),
    total: Number(r.total),
    paid: Number(r.paid),
    change_amount: Number(r.change_amount),
    payment_method: r.payment_method,
    created_at: new Date(r.created_at),
    item_count: Number(r.item_count),
  }));
}

const PRODUCTS_SQL = `SELECT si.product_name AS name, SUM(si.qty) AS qty, SUM(si.line_total) AS total
  FROM sale_items si
  JOIN sales s ON s.id = si.sale_id
  WHERE s.created_at >= ? AND s.created_at < ?
  GROUP BY si.product_name
  ORDER BY qty DESC, name ASC
  LIMIT 10`;

function toSummary(row: ReportTotalsRow | undefined): ReportSummary {
  const subtotal = Number(row?.subtotal ?? 0);
  const cost = Number(row?.cost ?? 0);
  return {
    count: Number(row?.count ?? 0),
    subtotal,
    tax: Number(row?.tax ?? 0),
    total: Number(row?.total ?? 0),
    itemsSold: Number(row?.items_sold ?? 0),
    profit: Math.round(subtotal - cost),
  };
}

function toProducts(rows: ReportProductRow[]): ReportProduct[] {
  return rows.map((r) => ({
    name: r.name,
    qty: Number(r.qty),
    total: Number(r.total),
  }));
}

function toMonths(rows: ReportMonthRow[]): ReportMonth[] {
  const byMonth = new Map(rows.map((row) => [Number(row.month), row]));
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const row = byMonth.get(month);
    const subtotal = Number(row?.subtotal ?? 0);
    const cost = Number(row?.cost ?? 0);
    return {
      month,
      count: Number(row?.count ?? 0),
      itemsSold: Number(row?.items_sold ?? 0),
      subtotal,
      tax: Number(row?.tax ?? 0),
      total: Number(row?.total ?? 0),
      profit: Math.round(subtotal - cost),
    };
  });
}

export async function getReport(
  from: string,
  to: string,
): Promise<SalesReport> {
  const [start, end] = dayRange(from, to);
  const [totalsResult, dayResult, productResult] = await Promise.all([
    pool.query<ReportTotalsRow[]>(TOTALS_SQL, [start, end, start, end]),
    pool.query<ReportDayRow[]>(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS date,
              COUNT(*) AS count,
              COALESCE(SUM(subtotal), 0) AS subtotal,
              COALESCE(SUM(tax_amount), 0) AS tax,
              COALESCE(SUM(total), 0) AS total
       FROM sales WHERE created_at >= ? AND created_at < ?
       GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
       ORDER BY date DESC`,
      [start, end],
    ),
    pool.query<ReportProductRow[]>(PRODUCTS_SQL, [start, end]),
  ]);

  const days: ReportDay[] = dayResult[0].map((r) => ({
    date: r.date,
    count: Number(r.count),
    subtotal: Number(r.subtotal),
    tax: Number(r.tax),
    total: Number(r.total),
  }));

  return {
    summary: toSummary(totalsResult[0][0]),
    days,
    products: toProducts(productResult[0]),
  };
}

export async function getAnnualReport(year: number): Promise<AnnualReport> {
  const start = `${year}-01-01 00:00:00`;
  const end = `${year + 1}-01-01 00:00:00`;
  const [totalsResult, monthResult, productResult] = await Promise.all([
    pool.query<ReportTotalsRow[]>(TOTALS_SQL, [start, end, start, end]),
    pool.query<ReportMonthRow[]>(MONTHLY_SQL, [start, end, start, end]),
    pool.query<ReportProductRow[]>(PRODUCTS_SQL, [start, end]),
  ]);
  return {
    summary: toSummary(totalsResult[0][0]),
    months: toMonths(monthResult[0]),
    products: toProducts(productResult[0]),
  };
}

export async function getSalesYears(currentYear: number): Promise<number[]> {
  const [rows] = await pool.query<ReportYearRow[]>(
    "SELECT DISTINCT YEAR(created_at) AS year FROM sales ORDER BY year DESC",
  );
  const years = new Set(rows.map((row) => Number(row.year)));
  years.add(currentYear);
  return [...years].sort((a, b) => b - a);
}

export async function getMonthlyReport(
  from: string,
  to: string,
): Promise<ReportMonth[]> {
  const [start, end] = dayRange(from, to);
  const [rows] = await pool.query<ReportMonthRow[]>(MONTHLY_SQL, [
    start,
    end,
    start,
    end,
  ]);
  return toMonths(rows);
}

export async function getSaleDetail(id: number): Promise<SaleDetail | null> {
  const [saleRows] = await pool.query<SaleDetailRow[]>(
    `SELECT id, invoice_no, subtotal, discount, tax_rate, tax_amount,
            payment_fee_type, payment_fee_value, payment_fee,
            total, paid, change_amount, payment_method,
            COALESCE((SELECT u.name FROM users u WHERE u.id = sales.cashier_id), cashier_name) AS cashier_name,
            created_at
     FROM sales WHERE id = ?`,
    [id],
  );
  const sale = saleRows[0];
  if (!sale) return null;

  const [itemRows] = await pool.query<SaleItemRow[]>(
    `SELECT id, product_name, price, qty, line_total
     FROM sale_items WHERE sale_id = ? ORDER BY id`,
    [id],
  );

  return {
    id: Number(sale.id),
    invoice_no: sale.invoice_no,
    subtotal: Number(sale.subtotal),
    discount: Number(sale.discount),
    tax_rate: Number(sale.tax_rate),
    tax_amount: Number(sale.tax_amount),
    payment_fee_type: normalizeFeeType(sale.payment_fee_type),
    payment_fee_value: Number(sale.payment_fee_value ?? 0),
    payment_fee: Number(sale.payment_fee ?? 0),
    total: Number(sale.total),
    paid: Number(sale.paid),
    change_amount: Number(sale.change_amount),
    payment_method: sale.payment_method,
    cashier_name: sale.cashier_name ?? "",
    created_at: new Date(sale.created_at),
    items: itemRows.map((item) => ({
      id: Number(item.id),
      product_name: item.product_name,
      price: Number(item.price),
      qty: Number(item.qty),
      line_total: Number(item.line_total),
    })),
  };
}
