import type { PaymentFeeConfig, PaymentFeeType } from "./types";

export const PAYMENT_FEE_TYPE_LABELS: Record<PaymentFeeType, string> = {
  none: "Tanpa biaya",
  percent: "Persen (%)",
  fixed: "Nominal (Rp)",
};

// Label lama untuk transaksi sebelum metode pembayaran menjadi tabel.
export const LEGACY_PAYMENT_LABELS: Record<string, string> = {
  cash: "Tunai",
  qris: "QRIS",
  debit: "Kartu Debit",
};

export function paymentLabel(value: string): string {
  return LEGACY_PAYMENT_LABELS[value] ?? value;
}

export function normalizeFeeType(value: unknown): PaymentFeeType {
  return value === "percent" || value === "fixed" ? value : "none";
}

export function sanitizeFeeValue(type: PaymentFeeType, value: unknown): number {
  if (type === "none") return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  const max = type === "percent" ? 100 : 1_000_000_000;
  const capped = Math.min(num, max);
  return Math.round(capped * 100) / 100;
}

export function calcPaymentFee(base: number, fee: PaymentFeeConfig): number {
  if (!Number.isFinite(base) || base <= 0) return 0;
  if (fee.type === "percent") {
    return Math.round((base * fee.value) / 100);
  }
  if (fee.type === "fixed") {
    return Math.round(fee.value);
  }
  return 0;
}

export function feeLabel(type: PaymentFeeType, value: number): string {
  if (type === "percent") return `Biaya layanan (${value}%)`;
  return "Biaya layanan";
}
