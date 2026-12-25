"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AnnualReportContent,
  type AnnualMonth,
} from "@/components/reports/annual-report-content";
import { Modal } from "@/components/ui/modal";
import type { ReportProduct, ReportSummary } from "@/lib/types";

export type AnnualReportData = {
  year: number;
  summary: ReportSummary;
  months: AnnualMonth[];
  products: ReportProduct[];
};

export function AnnualReportDialog({
  currentYear,
  reports,
}: {
  currentYear: number;
  reports: AnnualReportData[];
}) {
  const [open, setOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const report =
    reports.find((item) => item.year === selectedYear) ?? reports[0];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-muted transition hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M9 13h6M9 17h6" />
        </svg>
        Laporan Tahunan
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Laporan Tahunan ${report?.year ?? currentYear}`}
        size="2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-fg"
            >
              Tutup
            </button>
            <Link
              href={`/reports/annual?year=${report?.year ?? currentYear}&print=1`}
              target="_blank"
              rel="noopener"
              className="cursor-pointer rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
            >
              Cetak PDF
            </Link>
          </>
        }
      >
        {report && (
          <div className="space-y-5">
            {reports.length > 1 && (
              <label className="inline-flex items-center gap-2 text-sm text-muted">
                Tahun
                <select
                  value={report.year}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="cursor-pointer rounded-xl border border-line bg-bg px-3 py-2 text-sm text-fg outline-none transition focus:border-brand"
                >
                  {reports.map((item) => (
                    <option key={item.year} value={item.year}>
                      {item.year}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <AnnualReportContent
              year={report.year}
              summary={report.summary}
              months={report.months}
              products={report.products}
            />
          </div>
        )}
      </Modal>
    </>
  );
}
