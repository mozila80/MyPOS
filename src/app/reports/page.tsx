import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { formatDate, formatRupiah } from "@/lib/format";
import { getReport } from "@/lib/queries";

export const dynamic = "force-dynamic";

function jakartaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

function shiftDate(ymd: string, days: number) {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export default async function ReportsPage(props: PageProps<"/reports">) {
  await requireAdminPage();
  const today = jakartaToday();
  const monthStart = `${today.slice(0, 8)}01`;
  const weekStart = shiftDate(today, -6);
  const { from: fromParam, to: toParam } = await props.searchParams;

  let from =
    typeof fromParam === "string" && validDate(fromParam)
      ? fromParam
      : monthStart;
  let to = typeof toParam === "string" && validDate(toParam) ? toParam : today;
  if (from > to) {
    [from, to] = [to, from];
  }

  const report = await getReport(from, to);
  const { summary, days, products } = report;

  const presets = [
    { label: "Hari ini", from: today, to: today },
    { label: "7 hari terakhir", from: weekStart, to: today },
    { label: "Bulan ini", from: monthStart, to: today },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Laporan</h1>
        <p className="mt-1 text-sm text-muted">
          Ringkasan penjualan, Omzet dan produk terlaris
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <form
          method="get"
          action="/reports"
          className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
        >
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">
              Dari tanggal
            </span>
            <input
              type="date"
              name="from"
              defaultValue={from}
              className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition focus:border-brand sm:w-44"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">
              Sampai tanggal
            </span>
            <input
              type="date"
              name="to"
              defaultValue={to}
              className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition focus:border-brand sm:w-44"
            />
          </label>
          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
          >
            Tampilkan
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Cepat:</span>
          {presets.map((preset) => {
            const active = preset.from === from && preset.to === to;
            return (
              <Link
                key={preset.label}
                href={`/reports?from=${preset.from}&to=${preset.to}`}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-line bg-surface text-muted hover:border-brand hover:text-brand"
                }`}
              >
                {preset.label}
              </Link>
            );
          })}
        </div>
      </div>

      <p className="text-sm text-muted">
        Periode: <span className="font-medium text-fg">{formatDate(from)}</span>{" "}
        – <span className="font-medium text-fg">{formatDate(to)}</span>
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Jumlah transaksi" value={String(summary.count)} />
        <SummaryCard label="Omzet" value={formatRupiah(summary.total)} />
        <SummaryCard label="Pajak" value={formatRupiah(summary.tax)} />
        <SummaryCard label="Item terjual" value={String(summary.itemsSold)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">Penjualan per hari</h2>
          </div>
          {days.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">
              Belum ada penjualan di periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-medium">Tanggal</th>
                    <th className="px-4 py-3 text-right font-medium">
                      Transaksi
                    </th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr key={day.date} className="border-t border-line">
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDate(day.date)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {day.count}
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">
                        {formatRupiah(day.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">Produk terlaris</h2>
          </div>
          {products.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">
              Belum ada produk terjual di periode ini.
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
