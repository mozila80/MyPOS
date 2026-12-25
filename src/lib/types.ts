import { DEFAULT_RECEIPT_ORDER, type ReceiptPart } from "./receipt";

export type Product = {
  id: number;
  sku: string;
  name: string;
  category: string;
  costPrice: number;
  price: number;
  stock: number;
  expiredAt: string | null;
  updatedAt: Date;
};

export type CartItem = {
  productId: number;
  name: string;
  price: number;
  qty: number;
  stock: number;
};

export type PaymentFeeType = "none" | "percent" | "fixed";

export type PaymentFeeConfig = {
  type: PaymentFeeType;
  value: number;
};

export type PaymentMethod = {
  id: number;
  code: string;
  name: string;
  feeType: PaymentFeeType;
  feeValue: number;
  isCash: boolean;
  isActive: boolean;
  sortOrder: number;
};

export type PaymentMethodInput = {
  id?: number;
  name: string;
  feeType: PaymentFeeType;
  feeValue: number;
  isCash: boolean;
  isActive: boolean;
};

export type UserRole = "admin" | "kasir";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrator",
  kasir: "Kasir",
};

export type User = {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  createdAt: Date;
};

export type UserInput = {
  username: string;
  name: string;
  role: UserRole;
  password?: string;
};

type BaseSale = {
  id: number;
  invoice_no: string;
  subtotal: number;
  discount: number;
  tax_rate: number;
  tax_amount: number;
  payment_fee_type: PaymentFeeType;
  payment_fee_value: number;
  payment_fee: number;
  total: number;
  paid: number;
  change_amount: number;
  payment_method: string;
  cashier_name: string;
  created_at: Date;
};

export type SaleSummary = BaseSale & {
  item_count: number;
};

export type SaleItem = {
  id: number;
  product_name: string;
  price: number;
  qty: number;
  line_total: number;
};

export type SaleDetail = BaseSale & {
  items: SaleItem[];
};

export type TodayStats = {
  count: number;
  total: number;
};

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; error: string };

export type CreateSaleInput = {
  items: { productId: number; qty: number }[];
  paymentMethod: number;
  paid: number;
};

export type CreatedSale = {
  id: number;
  invoiceNo: string;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  paymentFeeType: PaymentFeeType;
  paymentFeeValue: number;
  paymentFee: number;
  total: number;
  paid: number;
  change: number;
  paymentMethod: string;
  cashierName: string;
  createdAt: string;
};

export type ProductInput = {
  sku: string;
  name: string;
  category: string;
  costPrice: number;
  price: number;
  stock: number;
  expiredAt: string | null;
};

export type CategoryInput = {
  name: string;
};

export type SettingsInput = {
  name: string;
  description: string;
  address: string;
  phone: string;
  npwp: string;
  // Data URL gambar. undefined = tidak diubah, null = dihapus.
  favicon?: string | null;
  icon?: string | null;
  taxRate: number;
  paymentMethods: PaymentMethodInput[];
  receiptHeader: string;
  receiptFooter: string;
  receiptShowName: boolean;
  receiptShowDescription: boolean;
  receiptShowAddress: boolean;
  receiptShowPhone: boolean;
  receiptShowNpwp: boolean;
  receiptShowHeader: boolean;
  receiptShowFooter: boolean;
  receiptShowLogo: boolean;
  receiptOrder: ReceiptPart[];
};

export type Category = {
  id: number;
  name: string;
  productCount: number;
};

export type SiteSettings = {
  name: string;
  description: string;
  address: string;
  phone: string;
  npwp: string;
  hasFavicon: boolean;
  hasIcon: boolean;
  taxRate: number;
  paymentMethods: PaymentMethod[];
  receiptHeader: string;
  receiptFooter: string;
  receiptShowName: boolean;
  receiptShowDescription: boolean;
  receiptShowAddress: boolean;
  receiptShowPhone: boolean;
  receiptShowNpwp: boolean;
  receiptShowHeader: boolean;
  receiptShowFooter: boolean;
  receiptShowLogo: boolean;
  receiptOrder: ReceiptPart[];
  updatedAt: number;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  name: "MyPOS",
  description: "Sistem point of sale sederhana dengan Next.js dan MySQL.",
  address: "",
  phone: "",
  npwp: "",
  hasFavicon: false,
  hasIcon: false,
  taxRate: 0,
  paymentMethods: [
    {
      id: 1,
      code: "cash",
      name: "Tunai",
      feeType: "none",
      feeValue: 0,
      isCash: true,
      isActive: true,
      sortOrder: 1,
    },
    {
      id: 2,
      code: "qris",
      name: "QRIS",
      feeType: "none",
      feeValue: 0,
      isCash: false,
      isActive: true,
      sortOrder: 2,
    },
    {
      id: 3,
      code: "debit",
      name: "Kartu Debit",
      feeType: "none",
      feeValue: 0,
      isCash: false,
      isActive: true,
      sortOrder: 3,
    },
  ],
  receiptHeader: "",
  receiptFooter: "Terima kasih sudah berbelanja!",
  receiptShowName: true,
  receiptShowDescription: false,
  receiptShowAddress: true,
  receiptShowPhone: true,
  receiptShowNpwp: true,
  receiptShowHeader: true,
  receiptShowFooter: true,
  receiptShowLogo: true,
  receiptOrder: [...DEFAULT_RECEIPT_ORDER],
  updatedAt: 0,
};

export type DisplayItem = {
  name: string;
  qty: number;
  price: number;
  lineTotal: number;
};

export type DisplayState = {
  status: "idle" | "cart" | "payment" | "paid";
  items: DisplayItem[];
  subtotal: number;
  taxRate: number;
  tax: number;
  fee?: number;
  feeLabel?: string | null;
  total: number;
  method?: string | null;
  isCash?: boolean;
  paid?: number;
  change?: number;
  cashierName?: string | null;
  updatedAt: number;
};

export type ReportSummary = {
  count: number;
  subtotal: number;
  tax: number;
  total: number;
  itemsSold: number;
  profit: number;
};

export type ReportDay = {
  date: string;
  count: number;
  subtotal: number;
  tax: number;
  total: number;
};

export type ReportProduct = {
  name: string;
  qty: number;
  total: number;
};

export type ReportMonth = {
  month: number;
  count: number;
  itemsSold: number;
  subtotal: number;
  tax: number;
  total: number;
  profit: number;
};

export type SalesReport = {
  summary: ReportSummary;
  days: ReportDay[];
  products: ReportProduct[];
};

export type AnnualReport = {
  summary: ReportSummary;
  months: ReportMonth[];
  products: ReportProduct[];
};
