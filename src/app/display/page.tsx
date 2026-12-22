import { DisplayClient } from "@/components/display/display-client";
import { brandingUrl } from "@/lib/branding";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DisplayPage({
  searchParams,
}: {
  searchParams: Promise<{ cashier?: string | string[] }>;
}) {
  const [settings, params] = await Promise.all([getSettings(), searchParams]);
  const raw = params.cashier;
  const cashier = (
    (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase() ?? ""
  );
  return (
    <DisplayClient
      siteName={settings.name}
      description={settings.description}
      iconUrl={settings.hasIcon ? brandingUrl("icon", settings) : null}
      cashier={cashier}
    />
  );
}
