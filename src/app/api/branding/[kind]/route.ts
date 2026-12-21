import { getBrandingImage } from "@/lib/queries";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/branding/[kind]">,
) {
  const { kind } = await ctx.params;
  if (kind !== "favicon" && kind !== "icon") {
    return new Response("Not found", { status: 404 });
  }

  const image = await getBrandingImage(kind);
  if (!image) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
