"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  fetchAnnualReport,
  type AnnualReportData,
} from "@/actions/reports";
import { AnnualReportContent } from "@/components/reports/annual-report-content";
import { Modal } from "@/components/ui/modal";

export function AnnualReportDialog({
  currentYear,
  initialReport,
  availableYears,
}: {
  currentYear: number;
  initialReport: AnnualReportData;
  availableYears: number[];
}) {
  const [open, setOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [reports, setReports] = useState<AnnualReportData[]>([initialReport]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const report =
    reports.find((item) => item.year === selectedYear) ??
    (selectedYear === currentYear ? initialReport : undefined);
  const loadingYear = pending ? selectedYear : null;

  function changeYear(year: number) {
    setSelectedYear(year);
    setError(null);
    if (reports.some((item) => item.year === year)) return;
    if (year === currentYear) return;
    startTransition(async () => {
      const res = await fetchAnnualReport(year);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setReports((current) => [...current, res.data]);
    });
  }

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
        title={`Laporan Tahunan ${selectedYear}`}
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
              href={`/reports/annual?year=${selectedYear}&print=1`}
              target="_blank"
              rel="noopener"
              className="cursor-pointer rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
            >
              Cetak PDF
            </Link>
          </>
        }
      >
        <div className="space-y-5">
          {availableYears.length > 1 && (
            <label className="inline-flex items-center gap-2 text-sm text-muted">
              Tahun
              <select
                value={selectedYear}
                onChange={(e) => changeYear(Number(e.target.value))}
                disabled={pending}
                className="cursor-pointer rounded-xl border border-line bg-bg px-3 py-2 text-sm text-fg outline-none transition focus:border-brand disabled:cursor-wait disabled:opacity-60"
              >
                {availableYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
            >
              {error}
            </p>
          )}

          {report ? (
            <AnnualReportContent
              year={report.year}
              summary={report.summary}
              months={report.months}
              products={report.products}
            />
          ) : (
            <p className="py-10 text-center text-sm text-muted">
              {loadingYear ? "Memuat laporan..." : "Laporan belum tersedia."}
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
