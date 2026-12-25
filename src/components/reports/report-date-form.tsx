"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { DatePicker } from "@/components/ui/date-picker";

export function ReportDateForm({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const [fromValue, setFromValue] = useState(from);
  const [toValue, setToValue] = useState(to);
  const [pending, startTransition] = useTransition();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (fromValue) params.set("from", fromValue);
    if (toValue) params.set("to", toValue);
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `/reports?${query}` : "/reports");
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm text-muted">Periode:</span>
      <DatePicker
        variant="inline"
        value={fromValue}
        onChange={setFromValue}
        placeholder="Dari tanggal"
      />
      <span className="text-muted">–</span>
      <DatePicker
        variant="inline"
        value={toValue}
        onChange={setToValue}
        placeholder="Sampai tanggal"
      />
      <button
        type="submit"
        disabled={pending}
        className="ml-1 cursor-pointer rounded-full bg-brand px-3.5 py-1.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        Tampilkan
      </button>
    </form>
  );
}
