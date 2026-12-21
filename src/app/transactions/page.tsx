import { TransactionsClient } from "@/components/transactions/transactions-client";
import { brandingUrl } from "@/lib/branding";
import { getSales, getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const [sales, settings] = await Promise.all([getSales(), getSettings()]);

  return (
    <TransactionsClient
      sales={sales}
      settings={settings}
      iconUrl={
        settings.receiptShowLogo && settings.hasIcon
          ? brandingUrl("icon", settings)
          : null
      }
    />
  );
}
