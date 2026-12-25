"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createSale } from "@/actions/sales";
import { ReceiptView } from "@/components/receipt/receipt-view";
import { Modal } from "@/components/ui/modal";
import { calcPaymentFee, feeLabel } from "@/lib/fees";
import {
  formatDate,
  formatDateTime,
  formatRupiah,
  todayJakarta,
} from "@/lib/format";
import { playSuccessSound } from "@/lib/sound";
import type {
  CartItem,
  CreatedSale,
  DisplayState,
  PaymentFeeConfig,
  Product,
  SiteSettings,
  TodayStats,
} from "@/lib/types";

type Receipt = {
  sale: CreatedSale;
  items: { name: string; qty: number; price: number; lineTotal: number }[];
};

const CART_STORAGE_KEY = "mypos:cart";

const dateLabelFormat = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const timeLabelFormat = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

function formatClock(date: Date) {
  return `${dateLabelFormat.format(date)} ${timeLabelFormat.format(date).replace(/\./g, ":")}`;
}

function isExpired(product: Product) {
  return product.expiredAt !== null && product.expiredAt < todayJakarta();
}

let beepCtx: AudioContext | null = null;

function playAddToCartBeep() {
  try {
    if (!beepCtx || beepCtx.state === "closed") {
      beepCtx = new AudioContext();
    }
    if (beepCtx.state === "suspended") void beepCtx.resume();
    const now = beepCtx.currentTime;
    const osc = beepCtx.createOscillator();
    const gain = beepCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = 920;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.15, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(beepCtx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Abaikan bila browser tidak mengizinkan audio otomatis.
  }
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-2.5 shadow-sm transition hover:border-brand/50">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
        {label}
      </p>
      <p className="truncate text-lg font-bold leading-tight tabular-nums">
        {value}
      </p>
    </div>
  );
}

export function PosClient({
  products,
  stats,
  settings,
  iconUrl,
  cashierName,
  cashierUsername,
}: {
  products: Product[];
  stats: TodayStats;
  settings: SiteSettings;
  iconUrl: string | null;
  cashierName: string;
  cashierUsername: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua");
  const [page, setPage] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const cartLoaded = useRef(false);
  const cartKey = `${CART_STORAGE_KEY}:${cashierName}`;
  const [methodId, setMethodId] = useState<number>(
    settings.paymentMethods.find((m) => m.isActive)?.id ?? 0,
  );
  const [paidInput, setPaidInput] = useState("");
  const [payOpen, setPayOpen] = useState(false);
  const [expiredProduct, setExpiredProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [clock, setClock] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const tick = () => setClock(formatClock(new Date()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (receipt) playSuccessSound();
  }, [receipt]);

  // Restore the saved cart when coming back to the POS page.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(cartKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const restored = (parsed as Partial<CartItem>[])
            .map((item) => {
              const product = products.find(
                (p) => p.id === item.productId,
              );
              if (!product || product.stock <= 0) return null;
              const qty = Math.trunc(Number(item.qty ?? 0));
              if (!Number.isFinite(qty) || qty < 1) return null;
              const next: CartItem = {
                productId: product.id,
                name: product.name,
                price: product.price,
                qty: Math.min(qty, product.stock),
                stock: product.stock,
              };
              return next;
            })
            .filter((item): item is CartItem => item !== null);
          if (restored.length > 0) queueMicrotask(() => setCart(restored));
        }
      }
    } catch {
      // Ignore broken storage data.
    }
    cartLoaded.current = true;
    // Only restore once on mount; product list comes from the server render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Save the cart so it survives page navigation.
  useEffect(() => {
    if (!cartLoaded.current) return;
    try {
      if (cart.length === 0) {
        window.localStorage.removeItem(cartKey);
      } else {
        window.localStorage.setItem(cartKey, JSON.stringify(cart));
      }
    } catch {
      // Storage may be unavailable.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart]);

  // Lock page scroll on desktop so the POS fits one screen; restore on leave.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const apply = () => {
      document.documentElement.style.overflow = mq.matches ? "hidden" : "";
      document.body.style.overflow = mq.matches ? "hidden" : "";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  const categories = useMemo(
    () => ["Semua", ...Array.from(new Set(products.map((p) => p.category)))],
    [products],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== "Semua" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, query, category]);

  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = useState(12);
  const pageSizeRef = useRef(12);
  const hasProducts = filtered.length > 0;

  // Fit the product grid to the available height on desktop.
  useEffect(() => {
    const root = rootRef.current;
    const grid = gridRef.current;
    if (!root || !grid) return;
    const applySize = (next: number) => {
      if (pageSizeRef.current === next) return;
      pageSizeRef.current = next;
      setPageSize(next);
      setPage(1);
    };
    const update = () => {
      if (window.innerWidth < 1024) {
        applySize(12);
        return;
      }
      const gap = 12;
      const card = grid.querySelector<HTMLElement>("[data-product-card]");
      const cardHeight = card ? card.offsetHeight : 118;
      const footer = footerRef.current;
      const top =
        grid.getBoundingClientRect().top - root.getBoundingClientRect().top;
      const available =
        root.clientHeight - top - (footer ? footer.offsetHeight + gap : 0);
      const rows = Math.max(
        1,
        Math.floor((available + gap) / (cardHeight + gap)),
      );
      applySize(4 * rows);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [hasProducts]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const activeMethods = useMemo(
    () => settings.paymentMethods.filter((m) => m.isActive),
    [settings.paymentMethods],
  );
  const activeMethod =
    activeMethods.find((m) => m.id === methodId) ?? activeMethods[0] ?? null;
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const taxRate = settings.taxRate;
  const tax = Math.round((subtotal * taxRate) / 100);
  const baseTotal = subtotal + tax;
  const feeConfig: PaymentFeeConfig = {
    type: activeMethod?.feeType ?? "none",
    value: activeMethod?.feeValue ?? 0,
  };
  const fee = calcPaymentFee(baseTotal, feeConfig);
  const total = baseTotal + fee;
  const inCart = (productId: number) =>
    cart.find((item) => item.productId === productId)?.qty ?? 0;
  const isCash = activeMethod?.isCash ?? false;
  const paid = isCash ? Number(paidInput || 0) : total;
  const change = paid - total;
  const canConfirm =
    !pending && activeMethod !== null && (!isCash || paid >= total);

  function addToCart(product: Product) {
    if (isExpired(product)) {
      setExpiredProduct(product);
      return;
    }
    if (product.stock <= 0) return;
    const current = cart.find((item) => item.productId === product.id);
    if (current && current.qty >= product.stock) return;
    setError(null);
    playAddToCartBeep();
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                qty: item.qty + 1,
                stock: product.stock,
                price: product.price,
              }
            : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          qty: 1,
          stock: product.stock,
        },
      ];
    });
  }

  function setQty(productId: number, qty: number) {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, qty: Math.min(Math.max(qty, 1), item.stock) }
          : item,
      ),
    );
  }

  function removeItem(productId: number) {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }

  function clearCart() {
    setCart([]);
    setError(null);
  }

  // Mirror the cart and payment progress to the customer display (/display).
  useEffect(() => {
    const cartItems = cart.map((item) => ({
      name: item.name,
      qty: item.qty,
      price: item.price,
      lineTotal: item.price * item.qty,
    }));
    const payload: DisplayState = receipt
      ? {
          status: "paid",
          items: receipt.items,
          subtotal: receipt.sale.subtotal,
          taxRate: receipt.sale.taxRate,
          tax: receipt.sale.taxAmount,
          fee: receipt.sale.paymentFee,
          feeLabel:
            receipt.sale.paymentFee > 0
              ? feeLabel(
                  receipt.sale.paymentFeeType,
                  receipt.sale.paymentFeeValue,
                )
              : null,
          total: receipt.sale.total,
          method: receipt.sale.paymentMethod,
          paid: receipt.sale.paid,
          change: receipt.sale.change,
          cashierName: receipt.sale.cashierName,
          updatedAt: Date.now(),
        }
      : payOpen
        ? {
            status: "payment",
            items: cartItems,
            subtotal,
            taxRate,
            tax,
            fee,
            feeLabel:
              fee > 0 ? feeLabel(feeConfig.type, feeConfig.value) : null,
            total,
            method: activeMethod?.name ?? null,
            isCash,
            paid: isCash ? paid : total,
            change: isCash ? change : 0,
            cashierName,
            updatedAt: Date.now(),
          }
        : cart.length === 0
          ? {
              status: "idle",
              items: [],
              subtotal: 0,
              taxRate,
              tax: 0,
              total: 0,
              cashierName,
              updatedAt: Date.now(),
            }
          : {
              status: "cart",
              items: cartItems,
              subtotal,
              taxRate,
              tax,
              total: baseTotal,
              cashierName,
              updatedAt: Date.now(),
            };
    fetch("/api/display", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {});
  }, [
    cart,
    activeMethod,
    activeMethods,
    isCash,
    paidInput,
    payOpen,
    receipt,
    subtotal,
    taxRate,
    tax,
    baseTotal,
    fee,
    feeConfig.type,
    feeConfig.value,
    total,
    paid,
    change,
    cashierName,
  ]);

  function openPayment() {
    if (cart.length === 0 || pending) return;
    setError(null);
    setPayOpen(true);
  }

  function closePayment() {
    if (pending) return;
    setPayOpen(false);
    setError(null);
  }

  function handleCheckout() {
    if (!canConfirm) return;
    setError(null);
    const snapshot = cart;
    startTransition(async () => {
      const res = await createSale({
        items: snapshot.map((item) => ({
          productId: item.productId,
          qty: item.qty,
        })),
        paymentMethod: methodId,
        paid: isCash ? paid : total,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setReceipt({
        sale: res.data,
        items: snapshot.map((item) => ({
          name: item.name,
          qty: item.qty,
          price: item.price,
          lineTotal: item.price * item.qty,
        })),
      });
      setCart([]);
      setMethodId(activeMethods[0]?.id ?? 0);
      setPaidInput("");
      setPayOpen(false);
      router.refresh();
    });
  }

  return (
    <div
      ref={rootRef}
      className="flex flex-col gap-4 lg:h-[calc(100dvh-7rem)] lg:gap-5 lg:overflow-hidden"
    >
      <div className="page-header shrink-0 lg:gap-6">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="page-title">Kasir</h1>
            {cashierUsername && (
              <a
                href={`/display?cashier=${encodeURIComponent(cashierUsername)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-muted shadow-sm transition hover:border-brand hover:text-brand"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="3" width="20" height="14" rx="2" />
                  <path d="M8 21h8M12 17v4" />
                </svg>
                Buka Display
              </a>
            )}
          </div>
          {clock && (
            <p className="text-xs text-muted tabular-nums sm:text-sm">
              {clock}
            </p>
          )}
        </div>
        <div className="flex w-full flex-col items-end lg:w-[380px]">
          <div className="grid w-full grid-cols-2 gap-3">
            <StatCard
              label="Transaksi hari ini"
              value={String(stats.count)}
            />
            <StatCard
              label="Omzet hari ini"
              value={formatRupiah(stats.total)}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row lg:gap-6">
        <section className="flex min-w-0 flex-col gap-3 lg:min-h-0 lg:flex-1">
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <label className="relative w-full sm:w-64">
              <span className="sr-only">Cari produk</span>
              <svg
                viewBox="0 0 24 24"
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari Produk atau SKU"
                className="w-full rounded-xl border border-line bg-surface py-2 pl-10 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand"
              />
            </label>
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
                  className={`shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    category === cat
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-surface text-muted hover:text-fg"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center text-sm text-muted">
              {products.length === 0
                ? "Belum ada produk. Tambahkan dulu di halaman Produk."
                : "Produk tidak ditemukan."}
            </div>
          ) : (
            <>
            <div
              ref={gridRef}
              className="thin-scroll grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4"
            >
              {paged.map((product) => {
                const qty = inCart(product.id);
                const soldOut = product.stock <= 0;
                const maxed = qty >= product.stock;
                const expired = isExpired(product);
                return (
                  <button
                    key={product.id}
                    type="button"
                    data-product-card
                    onClick={() => addToCart(product)}
                    disabled={soldOut || maxed}
                    className={`group relative flex cursor-pointer flex-col gap-1 rounded-xl border bg-surface p-3 text-left shadow-sm transition duration-150 hover:border-brand hover:bg-surface-2/40 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line disabled:hover:bg-surface disabled:hover:shadow-sm ${
                      expired ? "border-danger/50" : "border-line"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                        {product.category}
                      </span>
                      {qty > 0 && (
                        <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-bold leading-none text-brand-fg">
                          {qty}
                        </span>
                      )}
                    </div>
                    <span className="line-clamp-2 text-sm font-semibold leading-snug">
                      {product.name}
                    </span>
                    {product.sku && (
                      <span className="truncate font-mono text-[10px] text-muted">
                        {product.sku}
                      </span>
                    )}
                    <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-line/70 pt-2">
                      <span className="text-sm font-semibold tabular-nums text-brand">
                        {formatRupiah(product.price)}
                      </span>
                      <span
                        className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          expired || soldOut
                            ? "bg-danger-soft text-danger"
                            : product.stock <= 5
                              ? "bg-warn-soft text-warn"
                              : "bg-surface-2 text-muted"
                        }`}
                      >
                        {expired
                          ? "Kedaluwarsa"
                          : soldOut
                            ? "Stok habis"
                            : `Stok ${product.stock}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div
              ref={footerRef}
              className="flex shrink-0 flex-wrap items-center justify-between gap-3 pt-1"
            >
              <p className="text-xs text-muted">
                Menampilkan {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, filtered.length)} dari{" "}
                {filtered.length} produk
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-fg"
                >
                  Sebelumnya
                </button>
                <span className="min-w-14 text-center text-xs font-medium tabular-nums text-muted">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-fg"
                >
                  Berikutnya
                </button>
              </div>
            </div>
            </>
          )}
          </div>
        </section>

        <aside className="min-h-0 lg:relative lg:w-[380px] lg:shrink-0">
          <div className="flex max-h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-md lg:absolute lg:inset-0">
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
              <h2 className="text-base font-semibold">
                Keranjang{" "}
                {cart.length > 0 && (
                  <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">
                    {cart.reduce((n, item) => n + item.qty, 0)}
                  </span>
                )}
              </h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                  Kosongkan
                </button>
              )}
            </div>

            <div className="flex min-h-0 flex-1 flex-col bg-bg/50 px-4 py-2">
            {cart.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-surface-2 text-muted">
                  <svg
                    viewBox="0 0 24 24"
                    className="size-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="9" cy="20" r="1.5" />
                    <circle cx="17" cy="20" r="1.5" />
                    <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6" />
                  </svg>
                </span>
                <div>
                  <p className="text-sm font-semibold">Keranjang kosong</p>
                  <p className="mt-1 text-xs text-muted">
                    Pilih produk untuk menambahkannya ke keranjang.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="thin-scroll -mr-2 min-h-0 max-h-[42vh] flex-1 divide-y divide-line overflow-y-auto py-1 pr-2 lg:max-h-none">
                {[...cart].reverse().map((item) => (
                  <li
                    key={item.productId}
                    className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold leading-5">
                        {item.name}
                      </p>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        {formatRupiah(item.price * item.qty)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="inline-flex shrink-0 items-center rounded-lg border border-line bg-surface-2">
                        <button
                          type="button"
                          aria-label={`Kurangi ${item.name}`}
                          onClick={() => setQty(item.productId, item.qty - 1)}
                          disabled={item.qty <= 1}
                          className="grid size-7 cursor-pointer place-items-center rounded-l-lg text-muted transition hover:bg-surface hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Tambah ${item.name}`}
                          onClick={() => setQty(item.productId, item.qty + 1)}
                          disabled={item.qty >= item.stock}
                          className="grid size-7 cursor-pointer place-items-center rounded-r-lg text-muted transition hover:bg-surface hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                      <span className="min-w-0 flex-1 truncate text-xs text-muted tabular-nums">
                        × {formatRupiah(item.price)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Hapus ${item.name}`}
                        onClick={() => removeItem(item.productId)}
                        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-surface-2 text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="size-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          aria-hidden="true"
                        >
                          <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            </div>

            {cart.length > 0 && (
              <div className="shrink-0 space-y-3 border-t border-line bg-surface px-4 py-4">
                <div className="space-y-1.5 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="text-muted">Subtotal</span>
                    <span className="tabular-nums">{formatRupiah(subtotal)}</span>
                  </div>
                  {taxRate > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted">Pajak ({taxRate}%)</span>
                      <span className="tabular-nums">{formatRupiah(tax)}</span>
                    </div>
                  )}
                  {fee > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted">
                        {feeLabel(feeConfig.type, feeConfig.value)}
                      </span>
                      <span className="tabular-nums">{formatRupiah(fee)}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-line pt-3">
                  <span className="text-sm font-medium text-muted">Total</span>
                  <span className="text-2xl font-bold tabular-nums text-brand">
                    {formatRupiah(baseTotal)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={openPayment}
                  disabled={cart.length === 0 || pending}
                  className="w-full shrink-0 cursor-pointer rounded-xl bg-brand px-4 py-3.5 text-sm font-bold text-brand-fg shadow-sm transition hover:bg-brand-hover hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pending ? "Memproses..." : "Pilih Metode Pembayaran"}
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {payOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePayment();
          }}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-surface p-6 shadow-xl">
            <h2 id="payment-modal-title" className="text-lg font-semibold">
              Pembayaran
            </h2>
            <div className="mt-4 space-y-1.5 rounded-2xl border border-line bg-bg p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="tabular-nums">{formatRupiah(subtotal)}</span>
              </div>
              {taxRate > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted">Pajak ({taxRate}%)</span>
                  <span className="tabular-nums">{formatRupiah(tax)}</span>
                </div>
              )}
              {fee > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted">
                    {feeLabel(feeConfig.type, feeConfig.value)}
                  </span>
                  <span className="tabular-nums">{formatRupiah(fee)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-line pt-1.5">
                <span className="text-muted">Total</span>
                <span className="text-xl font-semibold tabular-nums">
                  {formatRupiah(total)}
                </span>
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-muted">
                Metode Pembayaran
              </p>
              {activeMethods.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">
                  Belum ada metode pembayaran aktif. Aktifkan di halaman
                  Pengaturan.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
                  {activeMethods.map((m) => {
                    const mFeeAmount = calcPaymentFee(baseTotal, {
                      type: m.feeType,
                      value: m.feeValue,
                    });
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMethodId(m.id);
                          setPaidInput("");
                          setError(null);
                        }}
                        className={`flex min-w-[96px] flex-1 cursor-pointer flex-col items-center rounded-lg px-2 py-2 text-sm font-medium transition ${
                          activeMethod?.id === m.id
                            ? "bg-surface text-fg shadow-sm"
                            : "text-muted hover:text-fg"
                        }`}
                      >
                        <span>{m.name}</span>
                        {mFeeAmount > 0 && (
                          <span className="text-[11px] font-normal text-muted tabular-nums">
                            +{formatRupiah(mFeeAmount)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {isCash && (
              <div className="mt-4 space-y-2">
                <label
                  className="block text-xs font-medium text-muted"
                  htmlFor="paid"
                >
                  Uang Diterima
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">
                    Rp
                  </span>
                  <input
                    id="paid"
                    inputMode="numeric"
                    autoComplete="off"
                    autoFocus
                    value={
                      paidInput ? Number(paidInput).toLocaleString("id-ID") : ""
                    }
                    onChange={(e) => {
                      const digits = e.target.value
                        .replace(/\D/g, "")
                        .slice(0, 12);
                      setPaidInput(digits);
                    }}
                    placeholder="0"
                    className="w-full rounded-xl border border-line bg-bg py-2.5 pl-10 pr-4 text-right text-lg font-semibold tabular-nums outline-none transition focus:border-brand"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPaidInput(String(total))}
                    disabled={total <= 0}
                    className="cursor-pointer rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Uang Pas
                  </button>
                  {[50000, 100000].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => setPaidInput(String(amount))}
                      className="cursor-pointer rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-brand hover:text-brand"
                    >
                      {formatRupiah(amount)}
                    </button>
                  ))}
                </div>
                {paid > 0 && (
                  <div
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      change >= 0
                        ? "bg-brand-soft text-brand"
                        : "bg-danger-soft text-danger"
                    }`}
                  >
                    <span>{change >= 0 ? "Kembalian" : "Kurang"}</span>
                    <span className="tabular-nums">
                      {formatRupiah(Math.abs(change))}
                    </span>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {error}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closePayment}
                disabled={pending}
                className="cursor-pointer rounded-xl border border-line px-4 py-2.5 text-sm font-medium transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCheckout}
                disabled={!canConfirm}
                className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? "Memproses..." : `Bayar · ${formatRupiah(total)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {receipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Struk pembayaran"
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-surface p-6 shadow-xl">
            <div className="mb-4 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                <svg
                  viewBox="0 0 24 24"
                  className="size-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m5 12 5 5 9-10" />
                </svg>
                Transaksi Berhasil
              </span>
            </div>

            <ReceiptView
              settings={settings}
              iconUrl={iconUrl}
              invoiceNo={receipt.sale.invoiceNo}
              date={formatDateTime(receipt.sale.createdAt)}
              paymentMethod={receipt.sale.paymentMethod}
              cashierName={receipt.sale.cashierName}
              items={receipt.items}
              subtotal={receipt.sale.subtotal}
              taxRate={receipt.sale.taxRate}
              tax={receipt.sale.taxAmount}
              fee={receipt.sale.paymentFee}
              feeLabel={
                receipt.sale.paymentFee > 0
                  ? feeLabel(
                      receipt.sale.paymentFeeType,
                      receipt.sale.paymentFeeValue,
                    )
                  : null
              }
              total={receipt.sale.total}
              paid={receipt.sale.paid}
              change={receipt.sale.change}
            />

            <button
              type="button"
              autoFocus
              onClick={() => setReceipt(null)}
              className="mt-6 w-full cursor-pointer rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
            >
              Akhiri Transaksi
            </button>
          </div>
        </div>
      )}

      <Modal
        open={expiredProduct !== null}
        onClose={() => setExpiredProduct(null)}
        title="Produk Kedaluwarsa"
        size="sm"
        footer={
          <button
            type="button"
            onClick={() => setExpiredProduct(null)}
            className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
          >
            Mengerti
          </button>
        }
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            </svg>
          </span>
          <div className="min-w-0 space-y-1.5 text-sm">
            <p className="font-semibold">{expiredProduct?.name}</p>
            <p className="text-muted">
              Produk ini sudah kedaluwarsa sejak{" "}
              <span className="font-medium text-danger">
                {expiredProduct?.expiredAt
                  ? formatDate(expiredProduct.expiredAt)
                  : "-"}
              </span>
              . Produk tidak dapat ditambahkan ke keranjang.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
