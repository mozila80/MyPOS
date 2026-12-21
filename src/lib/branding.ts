import type { SiteSettings } from "./types";

export type BrandingKind = "favicon" | "icon";

export const BRANDING_FILES: Record<BrandingKind, string> = {
  favicon: "favicon.png",
  icon: "logo.png",
};

export function brandingUrl(
  kind: BrandingKind,
  settings: Pick<SiteSettings, "updatedAt">,
) {
  return `/assets/${BRANDING_FILES[kind]}?v=${settings.updatedAt}`;
}
