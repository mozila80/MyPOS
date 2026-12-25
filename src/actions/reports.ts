"use server";

import { ADMIN_ERROR, hasAdminSession } from "@/lib/action-helpers";
import { MONTH_NAMES } from "@/lib/format";
import { getAnnualReport } from "@/lib/queries";
import type {
  ActionResult,
  ReportMonth,
  ReportProduct,
  ReportSummary,
} from "@/lib/types";

export type AnnualReportData = {
  year: number;
  summary: ReportSummary;
  months: (ReportMonth & { name: string })[];
  products: ReportProduct[];
};

// Laporan tahunan dimuat saat tahun dipilih di modal, bukan semua tahun
// sekaligus saat halaman Laporan dibuka.
export async function fetchAnnualReport(
  year: number,
): Promise<ActionResult<AnnualReportData>> {
  if (!(await hasAdminSession())) return { ok: false, error: ADMIN_ERROR };
  const value = Number(year);
  if (!Number.isInteger(value) || value < 2000 || value > 2100) {
    return { ok: false, error: "Tahun tidak valid." };
  }
  const report = await getAnnualReport(value);
  return {
    ok: true,
    data: {
      year: value,
      summary: report.summary,
      months: report.months.map((row) => ({
        ...row,
        name: MONTH_NAMES[row.month - 1],
      })),
      products: report.products,
    },
  };
}
