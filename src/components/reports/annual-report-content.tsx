import { formatRupiah } from "@/lib/format";
import type {
  ReportMonth,
  ReportProduct,
  ReportSummary,
} from "@/lib/types";

export type AnnualMonth = ReportMonth & { name: string };

export function AnnualReportContent({
  year,
  storeName,
  summary,
  months,
  products,
}: {
  year: number;
  storeName?: string;
  summary: ReportSummary;
  months: AnnualMonth[];
  products: ReportProduct[];
}) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        {storeName ? `${storeName} · ` : ""}1 Januari – 31 Desember {year}
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <SummaryCard label="Jumlah Transaksi" value={String(summary.count)} />
        <SummaryCard label="Item Terjual" value={String(summary.itemsSold)} />
        <SummaryCard label="Omzet" value={formatRupiah(summary.total)} />
        <SummaryCard label="Pajak" value={formatRupiah(summary.tax)} />
        <SummaryCard label="Laba" value={formatRupiah(summary.profit)} />
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold">Penjualan per bulan</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-medium">Bulan</th>
                <th className="px-4 py-3 text-right font-medium">Transaksi</th>
                <th className="px-4 py-3 text-right font-medium">
                  Item Terjual
                </th>
                <th className="px-4 py-3 text-right font-medium">Omzet</th>
                <th className="px-4 py-3 text-right font-medium">Pajak</th>
                <th className="px-4 py-3 text-right font-medium">Laba</th>
              </tr>
            </thead>
            <tbody>
              {months.map((month) => (
                <tr key={month.month} className="border-t border-line">
                  <td className="whitespace-nowrap px-4 py-3">{month.name}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {month.count}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {month.itemsSold}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    {formatRupiah(month.total)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatRupiah(month.tax)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    {formatRupiah(month.profit)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line bg-surface-2 font-semibold">
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {summary.count}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {summary.itemsSold}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatRupiah(summary.total)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatRupiah(summary.tax)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatRupiah(summary.profit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold">Produk Terlaris</h2>
        </div>
        {products.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">
            Belum ada produk terjual di tahun ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-sm">
              <thead>
                <tr className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Produk</th>
                  <th className="px-4 py-3 text-right font-medium">Qty</th>
                  <th className="px-4 py-3 text-right font-medium">Omzet</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.name} className="border-t border-line">
                    <td className="px-4 py-3 font-medium">{product.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {product.qty}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {formatRupiah(product.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}
