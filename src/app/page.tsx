import { PosClient } from "@/components/pos/pos-client";
import { getSession } from "@/lib/auth";
import { brandingUrl } from "@/lib/branding";
import {
  getProducts,
  getSettings,
  getTodayStats,
  getUserName,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [products, stats, settings, session] = await Promise.all([
    getProducts(),
    getTodayStats(),
    getSettings(),
    getSession(),
  ]);
  const cashierName = session
    ? ((await getUserName(session.u)) ?? session.n)
    : "";
  return (
    <PosClient
      products={products}
      stats={stats}
      settings={settings}
      iconUrl={settings.hasIcon ? brandingUrl("icon", settings) : null}
      cashierName={cashierName}
      cashierUsername={session?.u ?? ""}
    />
  );
}
