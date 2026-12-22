"use client";

import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/pagination";
import { formatRupiah } from "@/lib/format";
import { playSuccessSound } from "@/lib/sound";
import type { DisplayState } from "@/lib/types";

const AD_SLIDES = ["/ads/ads.png", "/ads/ads1.png", "/ads/ads2.png"];
const AD_INTERVAL_MS = 4000;

const clockDateFormat = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const clockTimeFormat = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

const sliderStyle = {
  height: "100%",
  "--swiper-pagination-color": "#ffffff",
  "--swiper-pagination-bullet-inactive-color": "#ffffff",
  "--swiper-pagination-bullet-inactive-opacity": "0.55",
  "--swiper-pagination-bullet-size": "8px",
  "--swiper-pagination-bullet-horizontal-gap": "4px",
} as CSSProperties;

function formatClock(date: Date) {
  const time = clockTimeFormat
    .formatToParts(date)
    .filter((part) => part.type !== "literal")
    .map((part) => part.value)
    .join(":");
  return `${clockDateFormat.format(date)} ${time}`;
}

type CartRow = {
  kind: "active" | "exiting";
  item: DisplayState["items"][number];
  key: string;
};

function itemKey(item: DisplayState["items"][number]) {
  return `${item.name}|${item.price}`;
}

function AutoScrollItems({
  items,
  paid,
}: {
  items: DisplayState["items"];
  paid: boolean;
}) {
  const [prevItems, setPrevItems] = useState(items);
  // Newest item on top; older items move down as new items are added.
  const [rows, setRows] = useState<CartRow[]>(() =>
    items
      .slice()
      .reverse()
      .map((item) => ({
        kind: "active",
        item,
        key: `${itemKey(item)}|${item.qty}`,
      })),
  );
  const [exitingKeys, setExitingKeys] = useState<string[]>([]);

  if (items !== prevItems) {
    const nextByKey = new Map(items.map((item) => [itemKey(item), item]));
    const displayedKeys = new Set(rows.map((row) => itemKey(row.item)));

    // Keep the current display order; mark removed rows as exiting and let
    // existing exiting rows finish their animation.
    const keptRows: CartRow[] = rows.map((row) => {
      const key = itemKey(row.item);
      const nextItem = nextByKey.get(key);
      if (nextItem) {
        return {
          kind: "active",
          item: nextItem,
          key: `${key}|${nextItem.qty}`,
        };
      }
      if (row.kind === "exiting") return row;
      return {
        kind: "exiting",
        item: row.item,
        key: `exit-${key}-${row.key}`,
      };
    });

    // Newly added items go to the top; older items move down.
    const prevKeys = new Set(prevItems.map(itemKey));
    const addedRows: CartRow[] = items
      .filter(
        (item) =>
          !prevKeys.has(itemKey(item)) && !displayedKeys.has(itemKey(item)),
      )
      .reverse()
      .map((item) => ({
        kind: "active" as const,
        item,
        key: `${itemKey(item)}|${item.qty}`,
      }));

    const merged = [...addedRows, ...keptRows];
    setRows(merged);
    setPrevItems(items);
    setExitingKeys(
      merged.filter((row) => row.kind === "exiting").map((row) => row.key),
    );
  }

  useEffect(() => {
    if (exitingKeys.length === 0) return;
    const timer = setTimeout(() => {
      setRows((current) =>
        current.filter((row) => !exitingKeys.includes(row.key)),
      );
      setExitingKeys([]);
    }, 320);
    return () => clearTimeout(timer);
  }, [exitingKeys]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const signature = items
    .map((item) => `${item.name}|${item.qty}|${item.price}`)
    .join(";");

  useEffect(() => {
    const viewport = viewportRef.current;
    const list = listRef.current;
    if (!viewport || !list) return;

    let frame = 0;
    let offset = 0;
    let last = performance.now();
    let pauseUntil = 0;
    let returning = false;
    const speed = 28;

    list.style.transform = "translateY(0)";

    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const max = list.scrollHeight - viewport.clientHeight;

      if (max <= 0) {
        offset = 0;
        list.style.transform = "translateY(0)";
        return;
      }

      if (now < pauseUntil) {
        frame = requestAnimationFrame(tick);
        return;
      }

      if (returning) {
        offset = 0;
        returning = false;
        list.style.transform = "translateY(0)";
        frame = requestAnimationFrame(tick);
        return;
      }

      offset = Math.min(offset + (dt * speed) / 1000, max);
      list.style.transform = `translateY(-${offset}px)`;

      if (offset >= max) {
        returning = true;
        pauseUntil = now + 1500;
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [signature]);

  return (
    <section className="relative min-w-0 lg:min-h-0 lg:overflow-hidden">
      <div
        ref={viewportRef}
        className="max-h-[calc(100dvh-12rem)] overflow-hidden rounded-3xl border border-line bg-surface lg:max-h-none lg:h-full"
      >
        <ul
          ref={listRef}
          className="divide-y divide-line px-5 will-change-transform"
        >
          <li className="-mx-5 bg-surface-2 px-5 py-3 text-center text-lg font-semibold uppercase tracking-widest text-fg">
            Awal
          </li>
          {rows.map((row, index) => {
            const item = row.item;
            return (
              <li
                key={row.key}
                className={`flex items-start justify-between gap-4 py-4 ${
                  row.kind === "active" ? "cart-item-enter" : "cart-item-leave"
                } ${index === rows.length - 1 ? "border-b-0" : ""}`}
              >
                <div>
                  <p className="text-lg font-medium leading-snug">
                    {item.name}
                  </p>
                  <p className="mt-1 text-sm text-muted tabular-nums">
                    {item.qty} × {formatRupiah(item.price)}
                  </p>
                </div>
                <p className="text-lg font-semibold tabular-nums">
                  {formatRupiah(item.lineTotal)}
                </p>
              </li>
            );
          })}
          <li className="-mx-5 border-t-0 bg-surface-2 px-5 py-3 text-center text-lg font-semibold uppercase tracking-widest text-fg">
            Akhir
          </li>
        </ul>
      </div>

      {paid && (
        <div
          role="status"
          aria-label="Transaksi Berhasil"
          className="pay-overlay absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-3xl bg-bg/55 backdrop-blur-[2px]"
        >
          <span className="relative grid size-32 place-items-center">
            {Array.from({ length: 8 }).map((_, index) => (
              <span
                key={index}
                aria-hidden="true"
                className="pay-spark absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand"
                style={{ "--a": `${index * 45}deg` } as CSSProperties}
              />
            ))}
            <span className="pay-ring absolute inset-2 rounded-full bg-brand/50" />
            <span className="pay-ring pay-ring-2 absolute inset-2 rounded-full bg-brand/40" />
            <span className="pay-check relative grid size-28 place-items-center overflow-hidden rounded-full bg-brand text-brand-fg shadow-[0_0_45px_-8px_var(--brand)]">
              <span
                aria-hidden="true"
                className="pay-shine pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-white/50"
              />
              <svg
                viewBox="0 0 52 52"
                className="relative size-16"
                fill="none"
                stroke="currentColor"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M14 27l8 8 16-18"
                  pathLength={100}
                  className="pay-check-path"
                />
              </svg>
            </span>
          </span>
          <div className="text-center">
            <p className="text-xl font-semibold tracking-tight text-fg">
              Transaksi Berhasil
            </p>
            <p className="mt-1 text-xl font-semibold tracking-tight text-fg">
              Terima Kasih :)
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

const AdCarousel = memo(function AdCarousel() {
  useEffect(() => {
    // Load every slide up front so no slide appears blank when it rotates in.
    for (const src of AD_SLIDES) {
      const image = new Image();
      image.src = src;
    }
  }, []);

  return (
    <Swiper
      modules={[Autoplay, Pagination]}
      loop
      speed={700}
      autoplay={{ delay: AD_INTERVAL_MS, disableOnInteraction: false }}
      pagination={{ clickable: true }}
      className="h-full w-full"
      style={sliderStyle}
    >
      {AD_SLIDES.map((src, index) => (
        <SwiperSlide key={src} className="h-full w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={`Iklan ${index + 1}`}
            loading="eager"
            decoding="async"
            onError={(e) => {
              const img = e.currentTarget;
              const tries = Number(img.dataset.retry ?? "0");
              if (tries >= 3) return;
              img.dataset.retry = String(tries + 1);
              img.src = `${src}?retry=${tries + 1}`;
            }}
            className="h-full w-full object-cover"
          />
        </SwiperSlide>
      ))}
    </Swiper>
  );
});

// Jam sendiri supaya tick tiap detik tidak merender ulang seluruh layar.
function Clock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    const timeout = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(timeout);
      clearInterval(timer);
    };
  }, []);

  return (
    <span className="rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium text-muted tabular-nums">
      {now ? formatClock(now) : "\u00a0"}
    </span>
  );
}

export function DisplayClient({
  siteName,
  description,
  iconUrl,
  cashier,
}: {
  siteName: string;
  description: string;
  iconUrl: string | null;
  cashier: string;
}) {
  const [state, setState] = useState<DisplayState | null>(null);
  const previousStatusRef = useRef<DisplayState["status"] | null>(null);

  useEffect(() => {
    if (!cashier) return;
    let active = true;
    let lastRaw = "";
    async function load() {
      try {
        const res = await fetch(
          `/api/display?cashier=${encodeURIComponent(cashier)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const raw = await res.text();
        if (!active || raw === lastRaw) return;
        lastRaw = raw;
        const data = JSON.parse(raw) as { state: DisplayState | null };
        setState(data.state);
      } catch {
        // Keep the last displayed state while the network is unavailable.
      }
    }
    load();
    const timer = setInterval(load, 500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [cashier]);

  const status = state?.status ?? "idle";
  const items = state?.items ?? [];
  const subtotal = state?.subtotal ?? 0;
  const taxRate = state?.taxRate ?? 0;
  const tax = state?.tax ?? 0;
  const fee = state?.fee ?? 0;
  const total = state?.total ?? 0;
  const paid = state?.paid ?? 0;
  const change = state?.change ?? 0;
  const cashierName = state?.cashierName ?? "";
  const showSummary = status !== "idle" && items.length > 0;

  useEffect(() => {
    if (status === "paid" && previousStatusRef.current !== "paid") {
      playSuccessSound();
    }
    previousStatusRef.current = status;
  }, [status]);

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-bg">
      <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-6 p-4 sm:p-6">
        <header className="flex items-center justify-between gap-4 border-b border-line pb-5">
          <div className="flex items-center gap-3">
            {iconUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={iconUrl}
                alt=""
                className="size-12 rounded-2xl object-contain"
              />
            ) : (
              <span className="grid size-12 place-items-center rounded-2xl bg-brand text-lg font-bold text-brand-fg">
                {(siteName.trim().charAt(0) || "P").toUpperCase()}
              </span>
            )}
            <div>
              <p className="text-2xl font-semibold tracking-tight">
                {siteName}
              </p>
              {cashierName && (
                <p className="text-sm text-muted">
                  Hi, Aku{" "}
                  <strong className="font-semibold text-fg">
                    {cashierName}
                  </strong>
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {status !== "idle" && (
              <span className="rounded-full border border-line bg-surface-2 px-4 py-1.5 text-xs font-medium text-muted">
                {status === "paid"
                  ? "Pembayaran Selesai"
                  : status === "payment"
                    ? "Menunggu Pembayaran"
                    : "Pesanan Berjalan"}
              </span>
            )}
            <Clock />
          </div>
        </header>

        <div className="flex min-w-0 flex-1 flex-col gap-6 lg:flex-row">
          <aside className="hidden overflow-hidden rounded-3xl border border-line bg-surface lg:sticky lg:top-6 lg:block lg:h-[calc(100vh-9rem)] lg:w-[340px] lg:shrink-0 xl:w-[400px]">
            <AdCarousel />
          </aside>

          <div className="flex min-w-0 flex-1 flex-col lg:h-[calc(100vh-9rem)] lg:min-h-0">
            {!showSummary ? (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <p className="text-4xl font-semibold tracking-tight sm:text-5xl">
                  Selamat Datang Di {siteName}
                </p>
                <p className="mt-4 max-w-xl text-base text-muted">
                  {description || "Silakan sampaikan pesanan Anda ke kasir."}
                </p>
                {!cashier && (
                  <p className="mt-6 max-w-xl rounded-xl border border-dashed border-line bg-surface px-4 py-3 text-xs text-muted">
                    Layar ini belum ditautkan ke kasir. Buka dari tombol
                    &ldquo;Buka Display&rdquo; di halaman Kasir.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid flex-1 gap-6 lg:min-h-0 lg:grid-rows-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_360px] xl:grid-rows-1">
                <AutoScrollItems items={items} paid={status === "paid"} />

                <aside className="space-y-4">
                  <div className="rounded-3xl border border-line bg-surface p-6">
                    <div className="space-y-2 text-base">
                      <div className="flex justify-between">
                        <span className="text-muted">Subtotal</span>
                        <span className="tabular-nums">
                          {formatRupiah(subtotal)}
                        </span>
                      </div>
                      {taxRate > 0 && (
                        <div className="flex justify-between">
                          <span className="text-muted">Pajak ({taxRate}%)</span>
                          <span className="tabular-nums">
                            {formatRupiah(tax)}
                          </span>
                        </div>
                      )}
                      {fee > 0 && (
                        <div className="flex justify-between">
                          <span className="text-muted">
                            {state?.feeLabel || "Biaya layanan"}
                          </span>
                          <span className="tabular-nums">
                            {formatRupiah(fee)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-end justify-between border-t border-line pt-3">
                        <span className="text-base text-muted">Total</span>
                        <span className="text-4xl font-semibold tabular-nums text-brand">
                          {formatRupiah(total)}
                        </span>
                      </div>
                    </div>

                    {status !== "cart" && (
                      <div className="mt-5 space-y-2 border-t border-line pt-4 text-base">
                        {state?.method && (
                          <div className="flex justify-between">
                            <span className="text-muted">Metode</span>
                            <span className="font-medium">{state.method}</span>
                          </div>
                        )}
                        {status === "payment" && state?.isCash && (
                          <>
                            <div className="flex justify-between">
                              <span className="text-muted">Dibayar</span>
                              <span className="tabular-nums">
                                {formatRupiah(paid)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted">
                                {change >= 0 ? "Kembalian" : "Kurang"}
                              </span>
                              <span
                                className={`font-semibold tabular-nums ${
                                  change >= 0 ? "text-brand" : "text-danger"
                                }`}
                              >
                                {formatRupiah(Math.abs(change))}
                              </span>
                            </div>
                          </>
                        )}
                        {status === "paid" && (
                          <>
                            <div className="flex justify-between">
                              <span className="text-muted">Dibayar</span>
                              <span className="tabular-nums">
                                {formatRupiah(paid)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted">Kembalian</span>
                              <span className="font-semibold tabular-nums text-brand">
                                {formatRupiah(change)}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </aside>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
