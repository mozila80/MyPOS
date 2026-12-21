import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Nav } from "@/components/layout/nav";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { getSession } from "@/lib/auth";
import { brandingUrl } from "@/lib/branding";
import { getSettings } from "@/lib/queries";
import "./globals.css";

export const dynamic = "force-dynamic";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: settings.name,
    description: settings.description,
    icons: {
      icon: [
        {
          url: settings.hasFavicon
            ? brandingUrl("favicon", settings)
            : "/assets/favicon.ico",
          type: settings.hasFavicon ? undefined : "image/x-icon",
        },
      ],
      ...(settings.hasIcon
        ? { apple: [{ url: brandingUrl("icon", settings) }] }
        : {}),
    },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [settings, session] = await Promise.all([getSettings(), getSession()]);

  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-bg font-sans text-fg">
        <ThemeProvider>
          <Nav
            siteName={settings.name}
            iconUrl={settings.hasIcon ? brandingUrl("icon", settings) : null}
            role={session?.r ?? "kasir"}
            userName={session ? session.n : ""}
          />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
