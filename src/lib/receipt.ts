export const RECEIPT_PARTS = [
  "name",
  "logo",
  "description",
  "address",
  "phone",
  "npwp",
  "header",
  "footer",
] as const;

export type ReceiptPart = (typeof RECEIPT_PARTS)[number];

export const RECEIPT_PART_LABELS: Record<ReceiptPart, string> = {
  name: "Nama Toko",
  logo: "Logo",
  description: "Deskripsi",
  address: "Alamat",
  phone: "Nomor Telepon",
  npwp: "NPWP",
  header: "Header Resi",
  footer: "Footer Resi",
};

export const DEFAULT_RECEIPT_ORDER: ReceiptPart[] = [...RECEIPT_PARTS];

export function normalizeReceiptOrder(
  value: string | readonly string[] | null | undefined,
): ReceiptPart[] {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(",");
  const order: ReceiptPart[] = [];
  for (const item of raw) {
    const key = String(item).trim() as ReceiptPart;
    if (RECEIPT_PARTS.includes(key) && !order.includes(key)) {
      order.push(key);
    }
  }
  for (const part of RECEIPT_PARTS) {
    if (order.includes(part)) continue;
    const addressIndex = order.indexOf("address");
    if (part === "phone" && addressIndex !== -1) {
      order.splice(addressIndex + 1, 0, part);
    } else {
      order.push(part);
    }
  }
  // Footer selalu di posisi paling akhir.
  const footerIndex = order.indexOf("footer");
  if (footerIndex !== -1) {
    order.splice(footerIndex, 1);
    order.push("footer");
  }
  return order;
}
