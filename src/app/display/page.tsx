import { DisplayClient } from "@/components/display/display-client";
import { brandingUrl } from "@/lib/branding";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DisplayPage() {
  const settings = await getSettings();
  return (
    <DisplayClient
      siteName={settings.name}
      description={settings.description}
      iconUrl={settings.hasIcon ? brandingUrl("icon", settings) : null}
    />
  );
}
