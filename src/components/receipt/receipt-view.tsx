import { Fragment } from "react";
import { formatRupiah } from "@/lib/format";
import type { SiteSettings } from "@/lib/types";

export type ReceiptViewItem = {
  name: string;
  qty: number;
  price: number;
  lineTotal: number;
};

export function ReceiptView({
  settings,
  iconUrl,
  invoiceNo,
  date,
  paymentMethod,
  cashierName,
  items,
  subtotal,
  taxRate,
  tax,
  fee = 0,
  feeLabel = null,
  total,
  paid,
  change,
}: {
  settings: SiteSettings;
  iconUrl: string | null;
  invoiceNo: string;
  date: string;
  paymentMethod: string;
  cashierName: string;
  items: ReceiptViewItem[];
  subtotal: number;
  taxRate: number;
  tax: number;
  fee?: number;
  feeLabel?: string | null;
  total: number;
  paid?: number;
  change?: number;
}) {
  const logo = settings.receiptShowLogo && iconUrl ? iconUrl : null;

  return (
    <div className="whitespace-normal rounded-2xl border border-line bg-bg p-4 text-xs shadow-sm">
      <div className="flex flex-col items-center text-center">
        {settings.receiptOrder.map((part) => {
          if (part === "name") {
            return (
              settings.receiptShowName && (
                <p key={part} className="text-sm font-semibold">
                  {settings.name.trim() || "Nama Toko"}
                </p>
              )
            );
          }
          if (part === "logo") {
            return (
              logo && (
                <Fragment key={part}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logo}
                    alt=""
                    className="mx-auto mt-2 size-10 rounded-lg object-contain"
                  />
                </Fragment>
              )
            );
          }
          if (part === "description") {
            return (
              settings.receiptShowDescription &&
              settings.description.trim() && (
                <p key={part} className="mt-2 whitespace-pre-line text-muted">
                  {settings.description}
                </p>
              )
            );
          }
          if (part === "address") {
            return (
              settings.receiptShowAddress &&
              settings.address.trim() && (
                <p key={part} className="mt-1 whitespace-pre-line text-muted">
                  {settings.address}
                </p>
              )
            );
          }
          if (part === "phone") {
            return (
              settings.receiptShowPhone &&
              settings.phone.trim() && (
                <p key={part} className="mt-1 text-muted">
                  Telp: {settings.phone}
                </p>
              )
            );
          }
          if (part === "npwp") {
            return (
              settings.receiptShowNpwp &&
              settings.npwp.trim() && (
                <p key={part} className="mt-1 text-muted">
                  NPWP: {settings.npwp}
                </p>
              )
            );
          }
          if (part === "header") {
            return (
              settings.receiptShowHeader &&
              settings.receiptHeader.trim() && (
                <p key={part} className="mt-1 whitespace-pre-line text-muted">
                  {settings.receiptHeader}
                </p>
              )
            );
          }
          return null;
        })}
      </div>

      <p className="mt-2 text-left font-mono text-xs font-medium">
        {invoiceNo}
      </p>
      <p className="mt-1 text-left text-muted">{date}</p>
      <p className="text-left text-muted">Metode Pembayaran: {paymentMethod}</p>
      <p className="text-left text-muted">Kasir: {cashierName || "-"}</p>

      <div className="mt-3 border-t border-dashed border-line pt-2 text-left">
        {items.map((item, index) => (
          <div
            key={index}
            className={`flex items-start justify-between gap-3 ${
              index > 0 ? "mt-1.5 border-t border-line/60 pt-1.5" : ""
            }`}
          >
            <span>
              {item.name}
              <span className="block text-muted tabular-nums">
                {item.qty} × {formatRupiah(item.price)}
              </span>
            </span>
            <span className="whitespace-nowrap font-medium tabular-nums">
              {formatRupiah(item.lineTotal)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-2 space-y-1.5 border-t border-dashed border-line pt-2 text-left">
        <div className="flex justify-between">
          <span className="text-muted">Subtotal</span>
          <span className="tabular-nums">{formatRupiah(subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Pajak ({taxRate}%)</span>
          <span className="tabular-nums">{formatRupiah(tax)}</span>
        </div>
        {fee > 0 && (
          <div className="flex justify-between">
            <span className="text-muted">{feeLabel || "Biaya layanan"}</span>
            <span className="tabular-nums">{formatRupiah(fee)}</span>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-line pt-2">
          <span className="font-semibold">Total</span>
          <span className="text-base font-semibold tabular-nums">
            {formatRupiah(total)}
          </span>
        </div>
        {paid !== undefined && (
          <div className="flex justify-between">
            <span className="text-muted">Dibayar</span>
            <span className="tabular-nums">{formatRupiah(paid)}</span>
          </div>
        )}
        {change !== undefined && (
          <div className="flex justify-between">
            <span className="text-muted">Kembalian</span>
            <span className="font-semibold tabular-nums text-brand">
              {formatRupiah(change)}
            </span>
          </div>
        )}
      </div>

      {settings.receiptShowFooter && settings.receiptFooter.trim() && (
        <p className="mt-3 whitespace-pre-line border-t border-dashed border-line pt-3 text-center text-muted">
          {settings.receiptFooter}
        </p>
      )}
    </div>
  );
}
