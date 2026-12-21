import { SettingsClient } from "@/components/settings/settings-client";
import { requireAdminPage } from "@/lib/auth";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireAdminPage();
  const settings = await getSettings();
  return <SettingsClient settings={settings} userName={session.n} />;
}
