"use client";

import { useEffect, useState, useTransition } from "react";
import { fetchSaleDetail } from "@/actions/sales";
import { ReceiptView } from "@/components/receipt/receipt-view";
import { Pagination } from "@/components/ui/pagination";
import { feeLabel, paymentLabel } from "@/lib/fees";
import { formatDateTime, formatRupiah } from "@/lib/format";
import type { SaleDetail, SaleSummary, SiteSettings } from "@/lib/types";

const PAGE_SIZE = 10;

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
  const visibleSales = sales.filter((sale) => {
    if (cashierFilter !== "Semua" && sale.cashier_name.trim() !== cashierFilter) {
      return false;
    }
    if (!q) return true;
    return sale.invoice_no.toLowerCase().includes(q);
  });
  const totalPages = Math.max(1, Math.ceil(visibleSales.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedSales = visibleSales.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  useEffect(() => {
    if (!detail) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !pending) {
        setDetail(null);
        setDetailError(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail, pending]);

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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative block w-full max-w-sm">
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
              className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand"
            />
          </label>
          <label className="relative block w-full sm:w-56">
            <span className="sr-only">Filter kasir</span>
            <select
              value={cashierFilter}
              onChange={(e) => {
                setCashierFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter kasir"
              className="w-full cursor-pointer rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm outline-none transition focus:border-brand"
            >
              <option value="Semua">Semua Kasir</option>
              {cashierNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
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
                  <tr key={sale.id} className="border-t border-line">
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

      {detail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sale-detail-title"
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDetail();
          }}
        >
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-surface p-6 shadow-xl">
            <button
              type="button"
              onClick={closeDetail}
              aria-label="Tutup detail transaksi"
              className="absolute right-4 top-4 grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>

            <div id="sale-detail-title" className="sr-only">
              Detail transaksi {detail.invoice_no}
            </div>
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

            <button
              type="button"
              onClick={closeDetail}
              disabled={pending}
              className="mt-6 w-full cursor-pointer rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
