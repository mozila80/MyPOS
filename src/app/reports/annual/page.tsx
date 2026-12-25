import Link from "next/link";
import { AnnualReportContent } from "@/components/reports/annual-report-content";
import { PrintButton, PrintOnLoad } from "@/components/reports/print-button";
import { requireAdminPage } from "@/lib/auth";
import { MONTH_NAMES, todayJakarta } from "@/lib/format";
import { getMonthlyReport, getReport, getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AnnualReportPage(
  props: PageProps<"/reports/annual">,
) {
  await requireAdminPage();
  const { year: yearParam, print: printParam } = await props.searchParams;
  const parsedYear =
    typeof yearParam === "string" && /^\d{4}$/.test(yearParam)
      ? Number(yearParam)
      : null;
  const year =
    parsedYear && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : Number(todayJakarta().slice(0, 4));
  const [report, monthly, settings] = await Promise.all([
    getReport(`${year}-01-01`, `${year}-12-31`),
    getMonthlyReport(`${year}-01-01`, `${year}-12-31`),
    getSettings(),
  ]);
  const { summary, products } = report;
  const months = monthly.map((row) => ({
    ...row,
    name: MONTH_NAMES[row.month - 1],
  }));

  return (
    <div className="space-y-6">
      {printParam === "1" && <PrintOnLoad />}
      <div className="page-header">
        <h1 className="page-title">Laporan Tahunan {year}</h1>
        <div className="print-hidden flex flex-wrap items-center gap-2">
          <Link
            href="/reports"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-muted transition hover:border-brand hover:text-brand"
          >
            Kembali
          </Link>
          <PrintButton />
        </div>
      </div>

      <AnnualReportContent
        year={year}
        storeName={settings.name}
        summary={summary}
        months={months}
        products={products}
      />
    </div>
  );
}
