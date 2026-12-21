"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-lg">
        <h1 className="text-xl font-bold">Koneksi Database Terputus</h1>
        <p className="mt-3 text-sm text-muted">
          [ED01] Pastikan konfigurasi <strong>Database</strong> sudah benar, dan terhubung dengan <strong>Database</strong>
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 cursor-pointer rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg shadow-sm transition hover:bg-brand-hover hover:shadow-md"
        >
          Coba Lagi
        </button>
      </div>
    </div>
  );
}
