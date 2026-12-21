import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceiptView } from "@/components/receipt/receipt-view";
import { brandingUrl } from "@/lib/branding";
import { feeLabel, paymentLabel } from "@/lib/fees";
import { formatDateTime } from "@/lib/format";
import { getSaleDetail, getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function TransactionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const saleId = Number(id);
  if (!Number.isInteger(saleId) || saleId <= 0) notFound();

  const [sale, settings] = await Promise.all([
    getSaleDetail(saleId),
    getSettings(),
  ]);
  if (!sale) notFound();

  const iconUrl =
    settings.receiptShowLogo && settings.hasIcon
      ? brandingUrl("icon", settings)
      : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/transactions"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-fg"
      >
        ← Kembali ke transaksi
      </Link>

      <ReceiptView
        settings={settings}
        iconUrl={iconUrl}
        invoiceNo={sale.invoice_no}
        date={formatDateTime(sale.created_at)}
        paymentMethod={paymentLabel(sale.payment_method)}
        cashierName={sale.cashier_name}
        items={sale.items.map((item) => ({
          name: item.product_name,
          qty: item.qty,
          price: item.price,
          lineTotal: item.line_total,
        }))}
        subtotal={sale.subtotal}
        taxRate={sale.tax_rate}
        tax={sale.tax_amount}
        fee={sale.payment_fee}
        feeLabel={
          sale.payment_fee > 0
            ? feeLabel(sale.payment_fee_type, sale.payment_fee_value)
            : null
        }
        total={sale.total}
        paid={sale.paid}
        change={sale.change_amount}
      />
    </div>
  );
}
