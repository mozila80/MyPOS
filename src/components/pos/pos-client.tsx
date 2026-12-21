"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createSale } from "@/actions/sales";
import { ReceiptView } from "@/components/receipt/receipt-view";
import { calcPaymentFee, feeLabel } from "@/lib/fees";
import { formatDateTime, formatRupiah } from "@/lib/format";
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

export function PosClient({
  products,
  stats,
  settings,
  iconUrl,
  cashierName,
}: {
  products: Product[];
  stats: TodayStats;
  settings: SiteSettings;
  iconUrl: string | null;
  cashierName: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua");
  const [page, setPage] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [methodId, setMethodId] = useState<number>(
    settings.paymentMethods.find((m) => m.isActive)?.id ?? 0,
  );
  const [paidInput, setPaidInput] = useState("");
  const [payOpen, setPayOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (receipt) playSuccessSound();
  }, [receipt]);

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

  const PAGE_SIZE = 12;
  useEffect(() => {
    setPage(1);
  }, [query, category]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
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
    <div className="flex flex-col gap-4 lg:h-[calc(100vh-7rem)] lg:gap-5 lg:overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Kasir</h1>
          <p className="mt-1 text-sm text-muted">
            Pilih produk, lalu selesaikan pembayaran.
          </p>
        </div>
        <div className="flex gap-3">
          <div className="rounded-2xl border border-line bg-surface px-4 py-2.5 shadow-sm">
            <p className="text-xs text-muted">Transaksi hari ini</p>
            <p className="text-xl font-bold tabular-nums">{stats.count}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface px-4 py-2.5 shadow-sm">
            <p className="text-xs text-muted">Omzet hari ini</p>
            <p className="text-xl font-bold tabular-nums">
              {formatRupiah(stats.total)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex min-h-0 flex-col gap-3">
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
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
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari Produk atau SKU"
                className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand"
              />
            </label>
          </div>

          <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  category === cat
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-line bg-surface text-muted hover:text-fg"
                }`}
              >
                {cat}
              </button>
            ))}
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {paged.map((product) => {
                const qty = inCart(product.id);
                const soldOut = product.stock <= 0;
                const maxed = qty >= product.stock;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addToCart(product)}
                    disabled={soldOut || maxed}
                    className="group relative flex cursor-pointer flex-col gap-1.5 rounded-2xl border border-line bg-surface p-3.5 text-left shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-brand hover:bg-surface-2/40 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:border-line disabled:hover:bg-surface disabled:hover:shadow-sm"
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
                    <span className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug">
                      {product.name}
                    </span>
                    {product.sku && (
                      <span className="truncate font-mono text-[10px] text-muted">
                        {product.sku}
                      </span>
                    )}
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-[15px] font-semibold tabular-nums text-brand">
                        {formatRupiah(product.price)}
                      </span>
                      <span
                        className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          soldOut
                            ? "bg-danger-soft text-danger"
                            : product.stock <= 5
                              ? "bg-warn-soft text-warn"
                              : "bg-surface-2 text-muted"
                        }`}
                      >
                        {soldOut ? "Stok habis" : `Stok ${product.stock}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-muted">
                Menampilkan {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} dari{" "}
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

        <aside className="min-h-0 lg:sticky lg:top-4 lg:self-start lg:overflow-y-auto">
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-md">
            <div className="flex items-center justify-between">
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
                  className="cursor-pointer text-xs font-medium text-muted transition hover:text-danger"
                >
                  Kosongkan
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                Keranjang kosong
              </div>
            ) : (
              <ul className="max-h-[42vh] divide-y divide-line overflow-y-auto pr-1">
                {cart.map((item) => (
                  <li
                    key={item.productId}
                    className="flex items-start gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted tabular-nums">
                        {formatRupiah(item.price)} × {item.qty} ={" "}
                        <span className="font-medium text-fg">
                          {formatRupiah(item.price * item.qty)}
                        </span>
                      </p>
                      <div className="mt-2 inline-flex items-center rounded-full border border-line bg-surface-2">
                        <button
                          type="button"
                          aria-label={`Kurangi ${item.name}`}
                          onClick={() => setQty(item.productId, item.qty - 1)}
                          disabled={item.qty <= 1}
                          className="grid size-7 cursor-pointer place-items-center text-muted transition hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Tambah ${item.name}`}
                          onClick={() => setQty(item.productId, item.qty + 1)}
                          disabled={item.qty >= item.stock}
                          className="grid size-7 cursor-pointer place-items-center text-muted transition hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Hapus ${item.name}`}
                      onClick={() => removeItem(item.productId)}
                      className="cursor-pointer rounded-lg p-1 text-muted transition hover:bg-danger-soft hover:text-danger"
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
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-1.5 border-t border-line pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted">Subtotal</span>
                <span className="tabular-nums">{formatRupiah(subtotal)}</span>
              </div>
              {taxRate > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">Pajak ({taxRate}%)</span>
                  <span className="tabular-nums">{formatRupiah(tax)}</span>
                </div>
              )}
              {fee > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">
                    {feeLabel(feeConfig.type, feeConfig.value)}
                  </span>
                  <span className="tabular-nums">{formatRupiah(fee)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1">
                <span className="text-sm font-medium text-muted">Total</span>
                <span className="text-2xl font-bold tabular-nums text-brand">
                  {formatRupiah(baseTotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={openPayment}
              disabled={cart.length === 0 || pending}
              className="w-full cursor-pointer rounded-xl bg-brand px-4 py-3.5 text-sm font-bold text-brand-fg shadow-sm transition hover:bg-brand-hover hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending
                ? "Memproses..."
                : cart.length === 0
                  ? "Bayar"
                  : `Bayar - ${formatRupiah(baseTotal)}`}
            </button>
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
            <p className="mt-0.5 text-xs text-muted">
              Pilih metode pembayaran untuk menyelesaikan transaksi.
            </p>

            <div className="mt-5 space-y-1.5 rounded-2xl border border-line bg-bg p-4 text-sm">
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
                Metode pembayaran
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
                  Uang diterima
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
                    Uang pas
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
    </div>
  );
}
