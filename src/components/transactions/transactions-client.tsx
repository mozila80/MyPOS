"use client";

import { useState, useTransition, type FormEvent } from "react";
import { fetchSaleDetail } from "@/actions/sales";
import { ReceiptView } from "@/components/receipt/receipt-view";
import { DatePicker } from "@/components/ui/date-picker";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { feeLabel, paymentLabel } from "@/lib/fees";
import { formatDateTime, formatRupiah, todayJakarta } from "@/lib/format";
import type { SaleDetail, SaleSummary, SiteSettings } from "@/lib/types";

const PAGE_SIZE = 10;
const jakartaDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
});

function jakartaDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : jakartaDateFormat.format(date);
}

function shiftDate(ymd: string, days: number) {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function TransactionsClient({
  sales,
  settings,
  iconUrl,
}: {
  sales: SaleSummary[];
  settings: SiteSettings;
  iconUrl: string | null;
}) {
  const [query, setQuery] = useState("");
  const [cashierFilter, setCashierFilter] = useState("Semua");
  const today = todayJakarta();
  const [methodFilter, setMethodFilter] = useState("Semua");
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [draftFrom, setDraftFrom] = useState(today);
  const [draftTo, setDraftTo] = useState(today);
  const [detail, setDetail] = useState<SaleDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pending, startTransition] = useTransition();

  const q = query.trim().toLowerCase();
  const cashierNames = Array.from(
    new Set(
      sales
        .map((sale) => sale.cashier_name.trim())
        .filter((name) => name !== ""),
    ),
  ).sort((a, b) => a.localeCompare(b, "id"));
  const paymentMethods = Array.from(
    new Set(sales.map((sale) => paymentLabel(sale.payment_method))),
  ).sort((a, b) => a.localeCompare(b, "id"));
  const visibleSales = sales.filter((sale) => {
    if (cashierFilter !== "Semua" && sale.cashier_name.trim() !== cashierFilter) {
      return false;
    }
    if (
      methodFilter !== "Semua" &&
      paymentLabel(sale.payment_method) !== methodFilter
    ) {
      return false;
    }
    if (fromDate || toDate) {
      // Satu tanggal terisi = tampilkan hari itu saja. Dua tanggal = rentang.
      const single = !fromDate || !toDate;
      const start = single
        ? fromDate || toDate
        : fromDate <= toDate
          ? fromDate
          : toDate;
      const end = single
        ? fromDate || toDate
        : fromDate <= toDate
          ? toDate
          : fromDate;
      const saleDate = jakartaDate(sale.created_at);
      if (saleDate < start || saleDate > end) return false;
    }
    if (!q) return true;
    return sale.invoice_no.toLowerCase().includes(q);
  });
  const hasActiveFilter =
    q !== "" ||
    cashierFilter !== "Semua" ||
    methodFilter !== "Semua" ||
    fromDate !== today ||
    toDate !== today;
  const totalPages = Math.max(1, Math.ceil(visibleSales.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedSales = visibleSales.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  function openDetail(id: number) {
    if (pending) return;
    setDetailError(null);
    setLoadingId(id);
    startTransition(async () => {
      const res = await fetchSaleDetail(id);
      setLoadingId(null);
      if (!res.ok) {
        setDetailError(res.error);
        return;
      }
      setDetail(res.data);
    });
  }

  function closeDetail() {
    if (pending) return;
    setDetail(null);
    setDetailError(null);
  }

  const monthStart = `${today.slice(0, 8)}01`;
  const weekStart = shiftDate(today, -6);
  const presets = [
    { label: "Hari Ini", from: today, to: today },
    { label: "7 Hari Terakhir", from: weekStart, to: today },
    { label: "Bulan ini", from: monthStart, to: today },
  ];

  function resetFilters() {
    setQuery("");
    setCashierFilter("Semua");
    setMethodFilter("Semua");
    setFromDate(today);
    setToDate(today);
    setDraftFrom(today);
    setDraftTo(today);
    setPage(1);
  }

  function applyPeriod(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFromDate(draftFrom);
    setToDate(draftTo);
    setPage(1);
  }

  function applyPreset(from: string, to: string) {
    setDraftFrom(from);
    setDraftTo(to);
    setFromDate(from);
    setToDate(to);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Transaksi</h1>
      </div>

      {detailError && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {detailError}
        </p>
      )}

      {sales.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
            <form
              onSubmit={applyPeriod}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="mr-1 text-sm text-muted">Periode:</span>
              <DatePicker
                variant="inline"
                value={draftFrom}
                onChange={setDraftFrom}
                placeholder="Dari tanggal"
              />
              <span className="text-muted">–</span>
              <DatePicker
                variant="inline"
                value={draftTo}
                onChange={setDraftTo}
                placeholder="Sampai tanggal"
              />
              <button
                type="submit"
                className="ml-1 cursor-pointer rounded-full bg-brand px-3.5 py-1.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
              >
                Tampilkan
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-2">
              {presets.map((preset) => {
                const active =
                  preset.from === fromDate && preset.to === toDate;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.from, preset.to)}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-line bg-surface text-muted hover:border-brand hover:text-brand"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block w-full lg:max-w-sm">
              <span className="sr-only">Cari Resi</span>
              <svg
                viewBox="0 0 24 24"
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari Resi"
                className="w-full rounded-xl border border-line bg-bg py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand"
              />
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="cursor-pointer rounded-xl border border-line px-3.5 py-2.5 text-sm font-medium text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger"
                >
                  Reset
                </button>
              )}
              <label className="relative block sm:w-48">
                <span className="sr-only">Filter kasir</span>
                <select
                  value={cashierFilter}
                  onChange={(e) => {
                    setCashierFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter kasir"
                  className="w-full cursor-pointer rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition focus:border-brand"
                >
                  <option value="Semua">Semua Kasir</option>
                  {cashierNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="relative block sm:w-48">
                <span className="sr-only">Filter metode pembayaran</span>
                <select
                  value={methodFilter}
                  onChange={(e) => {
                    setMethodFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter metode pembayaran"
                  className="w-full cursor-pointer rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition focus:border-brand"
                >
                  <option value="Semua">Semua Metode</option>
                  {paymentMethods.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>
      )}

      {sales.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm text-muted">Belum ada transaksi.</p>
        </div>
      ) : visibleSales.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm text-muted">
            Tidak ada transaksi yang sesuai dengan filter.
          </p>
        </div>
      ) : (
        <>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Waktu</th>
                  <th className="px-4 py-3 font-medium">Kasir</th>
                  <th className="px-4 py-3 font-medium">Metode</th>
                  <th className="px-4 py-3 text-right font-medium">Item</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {pagedSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="border-t border-line transition hover:bg-surface-2/50"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium">
                      {sale.invoice_no}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted">
                      {formatDateTime(sale.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {sale.cashier_name || (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium">
                        {paymentLabel(sale.payment_method)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {sale.item_count}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatRupiah(sale.total)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(sale.id)}
                        disabled={pending}
                        className="inline-flex cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {loadingId === sale.id ? "Memuat..." : "Detail"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <Pagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={visibleSales.length}
          itemLabel="transaksi"
          onPageChange={setPage}
        />
        </>
      )}

      <Modal
        open={detail !== null}
        onClose={closeDetail}
        title="Detail Transaksi"
        size="xl"
        pending={pending}
        footer={
          <button
            type="button"
            onClick={closeDetail}
            disabled={pending}
            className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Tutup
          </button>
        }
      >
        {detail && (
          <ReceiptView
            settings={settings}
            iconUrl={iconUrl}
            invoiceNo={detail.invoice_no}
            date={formatDateTime(detail.created_at)}
            paymentMethod={paymentLabel(detail.payment_method)}
            cashierName={detail.cashier_name}
            items={detail.items.map((item) => ({
              name: item.product_name,
              qty: item.qty,
              price: item.price,
              lineTotal: item.line_total,
            }))}
            subtotal={detail.subtotal}
            taxRate={detail.tax_rate}
            tax={detail.tax_amount}
            fee={detail.payment_fee}
            feeLabel={
              detail.payment_fee > 0
                ? feeLabel(detail.payment_fee_type, detail.payment_fee_value)
                : null
            }
            total={detail.total}
            paid={detail.paid}
            change={detail.change_amount}
          />
        )}
      </Modal>
    </div>
  );
}
