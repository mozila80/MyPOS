import Link from "next/link";
import { AnnualReportDialog } from "@/components/reports/annual-report-dialog";
import { ReportDateForm } from "@/components/reports/report-date-form";
import { requireAdminPage } from "@/lib/auth";
import { formatDate, formatRupiah, MONTH_NAMES } from "@/lib/format";
import {
  getMonthlyReport,
  getReport,
  getSalesYears,
} from "@/lib/queries";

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

  const year = Number(today.slice(0, 4));
  const [report, availableYears] = await Promise.all([
    getReport(from, to),
    getSalesYears(year),
  ]);
  const annualReports = await Promise.all(
    availableYears.map(async (y) => {
      const [annual, monthly] = await Promise.all([
        getReport(`${y}-01-01`, `${y}-12-31`),
        getMonthlyReport(`${y}-01-01`, `${y}-12-31`),
      ]);
      return {
        year: y,
        summary: annual.summary,
        products: annual.products,
        months: monthly.map((row) => ({
          ...row,
          name: MONTH_NAMES[row.month - 1],
        })),
      };
    }),
  );
  const { summary, days, products } = report;

  const presets = [
    { label: "Hari Ini", from: today, to: today },
    { label: "7 Hari Terakhir", from: weekStart, to: today },
    { label: "Bulan ini", from: monthStart, to: today },
  ];

  const chartDays = [...days].reverse();
  const maxTotal = Math.max(...chartDays.map((day) => day.total), 1);
  const chartPoints = chartDays.map((day, index) => ({
    ...day,
    x: ((index + 0.5) / chartDays.length) * 100,
    y: 94 - (day.total / maxTotal) * 88,
  }));
  const linePoints = chartPoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Laporan</h1>
        <AnnualReportDialog currentYear={year} reports={annualReports} />
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
          <ReportDateForm key={`${from}-${to}`} from={from} to={to} />

          <div className="flex flex-wrap items-center gap-2">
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
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <SummaryCard label="Jumlah Transaksi" value={String(summary.count)} />
        <SummaryCard label="Item Terjual" value={String(summary.itemsSold)} />
        <SummaryCard label="Omzet" value={formatRupiah(summary.total)} />
        <SummaryCard label="Pajak" value={formatRupiah(summary.tax)} />
        <SummaryCard label="Laba" value={formatRupiah(summary.profit)} />
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold">Grafik Penjualan</h2>
        </div>
        {chartDays.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">
            Belum ada penjualan di periode ini.
          </p>
        ) : (
          <div className="thin-scroll overflow-x-auto px-4 py-5">
            <div
              style={{ minWidth: Math.max(chartDays.length * 40, 480) }}
            >
              <div className="relative h-48">
                <svg
                  className="absolute inset-0 size-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polygon
                    points={`0,100 ${linePoints} 100,100`}
                    style={{ fill: "var(--brand)", opacity: 0.12 }}
                  />
                  <polyline
                    points={linePoints}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    className="text-brand"
                  />
                </svg>
                {chartPoints.map((point) => (
                  <div
                    key={point.date}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 p-2"
                    style={{ left: `${point.x}%`, top: `${point.y}%` }}
                  >
                    <span className="block size-2.5 rounded-full border-2 border-surface bg-brand transition group-hover:scale-125" />
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-0.5 -translate-x-1/2 rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums opacity-0 shadow-md transition group-hover:opacity-100">
                      {formatRupiah(point.total)}
                    </span>
                  </div>
                ))}
              </div>
              <div
                className="mt-2 grid text-center text-[11px] text-muted"
                style={{
                  gridTemplateColumns: `repeat(${chartDays.length}, minmax(0, 1fr))`,
                }}
              >
                {chartPoints.map((point) => (
                  <span key={point.date} className="whitespace-nowrap">
                    {point.date.slice(8, 10)}/{point.date.slice(5, 7)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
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
            <h2 className="text-sm font-semibold">Produk Terlaris</h2>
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
