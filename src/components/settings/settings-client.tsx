"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { updateSettings } from "@/actions/settings";
import { brandingUrl } from "@/lib/branding";
import {
  PAYMENT_FEE_TYPE_LABELS,
  sanitizeFeeValue,
} from "@/lib/fees";
import { ReceiptView } from "@/components/receipt/receipt-view";
import { Modal } from "@/components/ui/modal";
import { RECEIPT_PART_LABELS, type ReceiptPart } from "@/lib/receipt";
import {
  type PaymentFeeType,
  type PaymentMethodInput,
  type SettingsInput,
  type SiteSettings,
} from "@/lib/types";

type ImageKind = "favicon" | "icon";

type SettingsTab = "identitas" | "pajak" | "pembayaran" | "resi";

type Pick = { dataUrl: string; fileName: string };

const MAX_BYTES = 3 * 1024 * 1024;

export function SettingsClient({
  settings,
  userName,
}: {
  settings: SiteSettings;
  userName: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<SettingsTab>("identitas");
  const [methodToDelete, setMethodToDelete] = useState<number | null>(null);
  const [name, setName] = useState(settings.name);
  const [description, setDescription] = useState(settings.description);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [npwp, setNpwp] = useState(settings.npwp);
  const [taxInput, setTaxInput] = useState(String(settings.taxRate));
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodInput[]>(
    () =>
      settings.paymentMethods.map((m) => ({
        id: m.id,
        name: m.name,
        feeType: m.feeType,
        feeValue: m.feeValue,
        isCash: m.isCash,
        isActive: m.isActive,
      })),
  );
  const [receiptHeader, setReceiptHeader] = useState(settings.receiptHeader);
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter);
  const [receiptShowName, setReceiptShowName] = useState(
    settings.receiptShowName,
  );
  const [receiptShowDescription, setReceiptShowDescription] = useState(
    settings.receiptShowDescription,
  );
  const [receiptShowAddress, setReceiptShowAddress] = useState(
    settings.receiptShowAddress,
  );
  const [receiptShowPhone, setReceiptShowPhone] = useState(
    settings.receiptShowPhone,
  );
  const [receiptShowNpwp, setReceiptShowNpwp] = useState(
    settings.receiptShowNpwp,
  );
  const [receiptShowHeader, setReceiptShowHeader] = useState(
    settings.receiptShowHeader,
  );
  const [receiptShowFooter, setReceiptShowFooter] = useState(
    settings.receiptShowFooter,
  );
  const [expandedTextPart, setExpandedTextPart] = useState<ReceiptPart | null>(
    null,
  );
  const [receiptShowLogo, setReceiptShowLogo] = useState(
    settings.receiptShowLogo,
  );
  const [receiptOrder, setReceiptOrder] = useState<ReceiptPart[]>(
    settings.receiptOrder,
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [faviconPick, setFaviconPick] = useState<Pick | null>(null);
  const [iconPick, setIconPick] = useState<Pick | null>(null);
  const [faviconRemove, setFaviconRemove] = useState(false);
  const [iconRemove, setIconRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // Sinkronkan daftar metode (termasuk id baru) setelah pengaturan disimpan.
  useEffect(() => {
    setPaymentMethods(
      settings.paymentMethods.map((m) => ({
        id: m.id,
        name: m.name,
        feeType: m.feeType,
        feeValue: m.feeValue,
        isCash: m.isCash,
        isActive: m.isActive,
      })),
    );
  }, [settings.paymentMethods]);

  const faviconPreview = faviconPick
    ? faviconPick.dataUrl
    : faviconRemove || !settings.hasFavicon
      ? null
      : brandingUrl("favicon", settings);
  const iconPreview = iconPick
    ? iconPick.dataUrl
    : iconRemove || !settings.hasIcon
      ? null
      : brandingUrl("icon", settings);

  const methodSnapshot = paymentMethods.map((m) => ({
    id: m.id ?? 0,
    name: m.name.trim(),
    feeType: m.feeType,
    feeValue: sanitizeFeeValue(m.feeType, m.feeValue),
    isCash: m.isCash,
    isActive: m.isActive,
  }));

  const currentSnapshot = {
    name,
    description,
    address,
    phone,
    npwp: npwp.trim(),
    taxRate: Math.round(Number(taxInput || 0) * 100) / 100,
    paymentMethods: methodSnapshot,
    receiptHeader,
    receiptFooter,
    receiptShowName,
    receiptShowDescription,
    receiptShowAddress,
    receiptShowPhone,
    receiptShowNpwp,
    receiptShowHeader,
    receiptShowFooter,
    receiptShowLogo,
    receiptOrder: receiptOrder.join(","),
    favicon: faviconPick ? faviconPick.dataUrl : faviconRemove ? "hapus" : "",
    icon: iconPick ? iconPick.dataUrl : iconRemove ? "hapus" : "",
  };
  const savedSnapshot = {
    name: settings.name,
    description: settings.description,
    address: settings.address,
    phone: settings.phone,
    npwp: settings.npwp,
    taxRate: Math.round(settings.taxRate * 100) / 100,
    paymentMethods: settings.paymentMethods.map((m) => ({
      id: m.id,
      name: m.name.trim(),
      feeType: m.feeType,
      feeValue: sanitizeFeeValue(m.feeType, m.feeValue),
      isCash: m.isCash,
      isActive: m.isActive,
    })),
    receiptHeader: settings.receiptHeader,
    receiptFooter: settings.receiptFooter,
    receiptShowName: settings.receiptShowName,
    receiptShowDescription: settings.receiptShowDescription,
    receiptShowAddress: settings.receiptShowAddress,
    receiptShowPhone: settings.receiptShowPhone,
    receiptShowNpwp: settings.receiptShowNpwp,
    receiptShowHeader: settings.receiptShowHeader,
    receiptShowFooter: settings.receiptShowFooter,
    receiptShowLogo: settings.receiptShowLogo,
    receiptOrder: settings.receiptOrder.join(","),
    favicon: "",
    icon: "",
  };
  const dirty =
    JSON.stringify(currentSnapshot) !== JSON.stringify(savedSnapshot);
  const canSave = dirty && !saved && !pending;

  function clearMessage() {
    setError(null);
    setSaved(false);
  }

  function pickImage(kind: ImageKind, file: File) {
    clearMessage();
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const isPng = file.type === "image/png" || ext === "png";
    if (!isPng) {
      setError("Format file harus PNG.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Ukuran file maksimal 3 MB.");
      return;
    }
    const type = "image/png";
    const reader = new FileReader();
    reader.onload = () => {
      const match = /^data:[^;,]*;base64,(.+)$/.exec(
        String(reader.result ?? ""),
      );
      if (!match) {
        setError("Gagal membaca file gambar.");
        return;
      }
      const picked = {
        dataUrl: `data:${type};base64,${match[1]}`,
        fileName: file.name,
      };
      if (kind === "favicon") {
        setFaviconPick(picked);
        setFaviconRemove(false);
      } else {
        setIconPick(picked);
        setIconRemove(false);
      }
    };
    reader.onerror = () => setError("Gagal membaca file gambar.");
    reader.readAsDataURL(file);
  }

  function removeImage(kind: ImageKind) {
    clearMessage();
    if (kind === "favicon") {
      setFaviconPick(null);
      setFaviconRemove(true);
    } else {
      setIconPick(null);
      setIconRemove(true);
    }
  }

  function movePartTo(from: number, to: number) {
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= receiptOrder.length ||
      to >= receiptOrder.length ||
      receiptOrder[from] === "footer" ||
      receiptOrder[to] === "footer"
    ) {
      return;
    }
    setReceiptOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    clearMessage();
  }

  function movePart(index: number, direction: -1 | 1) {
    movePartTo(index, index + direction);
  }

  function updateMethod(index: number, patch: Partial<PaymentMethodInput>) {
    setPaymentMethods((prev) =>
      prev.map((m, i) => (i === index ? { ...m, ...patch } : m)),
    );
    clearMessage();
  }

  function addMethod() {
    setPaymentMethods((prev) => [
      ...prev,
      {
        name: "",
        feeType: "none",
        feeValue: 0,
        isCash: false,
        isActive: true,
      },
    ]);
    clearMessage();
  }

  function removeMethod(index: number) {
    if (paymentMethods.length <= 1) return;
    setPaymentMethods((prev) => prev.filter((_, i) => i !== index));
    clearMessage();
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearMessage();
    const input: SettingsInput = {
      name,
      description,
      address,
      phone,
      npwp: npwp.trim(),
      taxRate: Math.round(Number(taxInput || 0) * 100) / 100,
      paymentMethods: paymentMethods.map((m) => ({
        ...(m.id ? { id: m.id } : {}),
        name: m.name.trim(),
        feeType: m.feeType,
        feeValue: sanitizeFeeValue(m.feeType, m.feeValue),
        isCash: m.isCash,
        isActive: m.isActive,
      })),
      receiptHeader,
      receiptFooter,
      receiptShowName,
      receiptShowDescription,
      receiptShowAddress,
      receiptShowPhone,
      receiptShowNpwp,
      receiptShowHeader,
      receiptShowFooter,
      receiptShowLogo,
      receiptOrder,
      ...(faviconPick
        ? { favicon: faviconPick.dataUrl }
        : faviconRemove
          ? { favicon: null }
          : {}),
      ...(iconPick
        ? { icon: iconPick.dataUrl }
        : iconRemove
          ? { icon: null }
          : {}),
    };
    startTransition(async () => {
      const res = await updateSettings(input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setFaviconPick(null);
      setIconPick(null);
      setFaviconRemove(false);
      setIconRemove(false);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Pengaturan
            </h1>
            <p className="mt-1 text-sm text-muted">
              Atur identitas toko, metode pembayaran, dan tampilan resi. Pilih
              tab untuk berpindah bagian.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
            <button
              type="submit"
              disabled={!canSave}
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-brand-fg shadow-sm transition hover:bg-brand-hover hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
            <p
              role="status"
              className={`text-xs ${
                saved ? "text-brand" : dirty ? "text-warn" : "text-muted"
              }`}
            >
              {saved
                ? "Pengaturan disimpan."
                : dirty
                  ? "Perubahan belum disimpan."
                  : "Tidak ada perubahan."}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Bagian pengaturan"
          className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-1 shadow-sm sm:grid-cols-4"
        >
          <button
            type="button"
            role="tab"
            id="settings-tab-identitas"
            aria-selected={tab === "identitas"}
            aria-controls="settings-panel-identitas"
            onClick={() => setTab("identitas")}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-medium transition ${
              tab === "identitas"
                ? "bg-brand text-brand-fg shadow-sm"
                : "text-muted hover:bg-surface-2 hover:text-fg"
            }`}
          >
            Identitas Toko
          </button>
          <button
            type="button"
            role="tab"
            id="settings-tab-pajak"
            aria-selected={tab === "pajak"}
            aria-controls="settings-panel-pajak"
            onClick={() => setTab("pajak")}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-medium transition ${
              tab === "pajak"
                ? "bg-brand text-brand-fg shadow-sm"
                : "text-muted hover:bg-surface-2 hover:text-fg"
            }`}
          >
            Pajak
          </button>
          <button
            type="button"
            role="tab"
            id="settings-tab-pembayaran"
            aria-selected={tab === "pembayaran"}
            aria-controls="settings-panel-pembayaran"
            onClick={() => setTab("pembayaran")}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-medium transition ${
              tab === "pembayaran"
                ? "bg-brand text-brand-fg shadow-sm"
                : "text-muted hover:bg-surface-2 hover:text-fg"
            }`}
          >
            Metode Pembayaran
          </button>
          <button
            type="button"
            role="tab"
            id="settings-tab-resi"
            aria-selected={tab === "resi"}
            aria-controls="settings-panel-resi"
            onClick={() => setTab("resi")}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-medium transition ${
              tab === "resi"
                ? "bg-brand text-brand-fg shadow-sm"
                : "text-muted hover:bg-surface-2 hover:text-fg"
            }`}
          >
            Resi
          </button>
        </div>

        {tab === "identitas" ? (
          <div
            role="tabpanel"
            id="settings-panel-identitas"
            aria-labelledby="settings-tab-identitas"
            className="space-y-5"
          >
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-semibold">Identitas Toko</h2>

              <div className="mt-5 space-y-5">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    Nama Toko
                  </span>
                  <input
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearMessage();
                    }}
                    placeholder="Masukkan Nama Toko"
                    className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    Alamat
                  </span>
                  <textarea
                    rows={2}
                    maxLength={255}
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      clearMessage();
                    }}
                    placeholder="Masukkan Alamat"
                    className="w-full resize-y rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    Nomor Telepon
                  </span>
                  <input
                    type="tel"
                    maxLength={40}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      clearMessage();
                    }}
                    placeholder="Masukkan Nomor Telepon"
                    className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    Deskripsi
                  </span>
                  <textarea
                    rows={2}
                    maxLength={255}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      clearMessage();
                    }}
                    placeholder="Masukkan Deskripsi"
                    className="w-full resize-y rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-semibold">Logo</h2>
              <p className="mt-0.5 text-xs text-muted">
                Favicon tampil di tab browser. Logo tampil di navigasi dan resi.
              </p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <ImageField
                  id="favicon-file"
                  label="Favicon"
                  preview={faviconPreview}
                  pickedName={faviconPick?.fileName ?? null}
                  canRemove={Boolean(faviconPreview)}
                  disabled={pending}
                  onPick={(file) => pickImage("favicon", file)}
                  onRemove={() => removeImage("favicon")}
                />
                <ImageField
                  id="icon-file"
                  label="Logo"
                  preview={iconPreview}
                  pickedName={iconPick?.fileName ?? null}
                  canRemove={Boolean(iconPreview)}
                  disabled={pending}
                  onPick={(file) => pickImage("icon", file)}
                  onRemove={() => removeImage("icon")}
                />
              </div>
            </section>

          </div>
        ) : tab === "pajak" ? (
          <div
            role="tabpanel"
            id="settings-panel-pajak"
            aria-labelledby="settings-tab-pajak"
            className="space-y-5"
          >
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-semibold">Pajak</h2>

              <div className="mt-5 space-y-5">
                <label className="block max-w-xs">
                  <span className="mb-1.5 block text-sm font-medium">
                    Pajak (%)
                  </span>
                  <div className="relative">
                    <input
                      required
                      type="number"
                      min={0}
                      max={100}
                      step={0.01}
                      inputMode="decimal"
                      value={taxInput}
                      onChange={(e) => {
                        setTaxInput(e.target.value);
                        clearMessage();
                      }}
                      placeholder="0"
                      className="w-full rounded-xl border border-line bg-bg py-2.5 pl-3.5 pr-8 text-sm tabular-nums outline-none transition placeholder:text-muted focus:border-brand"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">
                      %
                    </span>
                  </div>
                </label>

                <label className="block max-w-sm">
                  <span className="mb-1.5 block text-sm font-medium">
                    Nomor NPWP
                  </span>
                  <input
                    maxLength={40}
                    value={npwp}
                    onChange={(e) => {
                      setNpwp(e.target.value);
                      clearMessage();
                    }}
                    placeholder="Masukkan Nomor NPWP"
                    className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm tabular-nums outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>
              </div>
            </section>
          </div>
        ) : tab === "pembayaran" ? (
          <div
            role="tabpanel"
            id="settings-panel-pembayaran"
            aria-labelledby="settings-tab-pembayaran"
            className="space-y-5"
          >
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-semibold">Metode Pembayaran</h2>
              <div className="mt-5 space-y-3">
                {paymentMethods.map((method, index) => (
                  <div
                    key={method.id ?? `new-${index}`}
                    className="space-y-3 rounded-xl border border-line bg-bg p-4"
                  >
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="block min-w-[180px] flex-1">
                        <span className="mb-1.5 block text-xs font-medium text-muted">
                          Nama Metode Pembayaran
                        </span>
                        <input
                          required
                          maxLength={60}
                          value={method.name}
                          onChange={(e) =>
                            updateMethod(index, { name: e.target.value })
                          }
                          placeholder="Masukkan Nama Metode"
                          className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                        />
                      </label>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={method.isActive}
                        aria-label={`Aktifkan ${method.name || "metode"}`}
                        onClick={() =>
                          updateMethod(index, { isActive: !method.isActive })
                        }
                        className={`mb-0.5 cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium transition ${
                          method.isActive
                            ? "border-brand bg-brand-soft text-brand"
                            : "border-line text-muted hover:text-fg"
                        }`}
                      >
                        {method.isActive ? "Aktif" : "Nonaktif"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (paymentMethods.length <= 1) return;
                          setMethodToDelete(index);
                          clearMessage();
                        }}
                        disabled={paymentMethods.length <= 1 || pending}
                        className="cursor-pointer rounded-lg border border-line px-3 py-2 text-xs font-medium text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Hapus
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-muted">
                          Jenis Biaya
                        </span>
                        <select
                          value={method.feeType}
                          onChange={(e) => {
                            const type = e.target.value as PaymentFeeType;
                            updateMethod(index, {
                              feeType: type,
                              feeValue: type === "none" ? 0 : method.feeValue,
                            });
                          }}
                          className="w-full cursor-pointer rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm outline-none transition focus:border-brand"
                        >
                          {(
                            Object.keys(
                              PAYMENT_FEE_TYPE_LABELS,
                            ) as PaymentFeeType[]
                          ).map((type) => (
                            <option key={type} value={type}>
                              {PAYMENT_FEE_TYPE_LABELS[type]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-muted">
                          {method.feeType === "percent"
                            ? "Biaya (%)"
                            : "Biaya (Rp)"}
                        </span>
                        <div className="relative">
                          {method.feeType === "fixed" && (
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">
                              Rp
                            </span>
                          )}
                          <input
                            type="number"
                            min={0}
                            max={method.feeType === "percent" ? 100 : undefined}
                            step={method.feeType === "percent" ? 0.01 : 100}
                            inputMode="decimal"
                            disabled={method.feeType === "none"}
                            value={method.feeType === "none" ? "" : method.feeValue}
                            placeholder={method.feeType === "none" ? "0" : undefined}
                            onChange={(e) =>
                              updateMethod(index, {
                                feeValue:
                                  e.target.value === ""
                                    ? 0
                                    : Number(e.target.value),
                              })
                            }
                            className={`w-full rounded-xl border border-line bg-surface py-2.5 pr-3.5 text-sm tabular-nums outline-none transition focus:border-brand disabled:cursor-not-allowed disabled:opacity-50 ${
                              method.feeType === "fixed" ? "pl-10" : "pl-3.5"
                            }`}
                          />
                        </div>
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addMethod}
                disabled={pending}
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-50"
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
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Tambah Metode Pembayaran
              </button>
            </section>
          </div>
        ) : (
          <div
            role="tabpanel"
            id="settings-panel-resi"
            aria-labelledby="settings-tab-resi"
            className="space-y-5"
          >
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-semibold">Tampilan Resi</h2>

              <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-4">
                  <div>
                    <p className="mb-1.5 text-sm font-medium">Urutan Resi</p>
                    <ol className="space-y-1.5">
                      {receiptOrder.map((part, index) => {
                        const label = RECEIPT_PART_LABELS[part];
                        const customizable =
                          part === "header" || part === "footer";
                        const textValue =
                          part === "header" ? receiptHeader : receiptFooter;
                        const setTextValue =
                          part === "header" ? setReceiptHeader : setReceiptFooter;
                        const textPlaceholder =
                          part === "header"
                            ? "Masukkan Header Resi"
                            : "Masukkan Footer Resi";
                        const textLabel =
                          part === "header" ? "Header Resi" : "Footer Resi";
                        const checked =
                          part === "name"
                            ? receiptShowName
                            : part === "logo"
                              ? receiptShowLogo
                              : part === "description"
                                ? receiptShowDescription
                                : part === "address"
                                  ? receiptShowAddress
                                  : part === "phone"
                                    ? receiptShowPhone
                                    : part === "npwp"
                                      ? receiptShowNpwp
                                      : part === "header"
                                        ? receiptShowHeader
                                        : part === "footer"
                                          ? receiptShowFooter
                                          : true;
                        const setChecked = (value: boolean) => {
                          if (part === "name") setReceiptShowName(value);
                          else if (part === "logo") setReceiptShowLogo(value);
                          else if (part === "description") {
                            setReceiptShowDescription(value);
                          } else if (part === "address") {
                            setReceiptShowAddress(value);
                          } else if (part === "phone") {
                            setReceiptShowPhone(value);
                          } else if (part === "npwp") {
                            setReceiptShowNpwp(value);
                          } else if (part === "header") {
                            setReceiptShowHeader(value);
                          } else if (part === "footer") {
                            setReceiptShowFooter(value);
                          }
                          clearMessage();
                        };
                        const expanded = expandedTextPart === part;
                        return (
                          <li
                            key={part}
                            draggable={part !== "footer"}
                            onDragStart={(e) => {
                              if (part === "footer") return;
                              setDragIndex(index);
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData(
                                "text/plain",
                                String(index),
                              );
                            }}
                            onDragOver={(e) => {
                              if (dragIndex === null) return;
                              e.preventDefault();
                              e.dataTransfer.dropEffect = "move";
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const raw = e.dataTransfer.getData("text/plain");
                              const from =
                                dragIndex ?? (raw === "" ? NaN : Number(raw));
                              if (Number.isInteger(from))
                                movePartTo(from, index);
                              setDragIndex(null);
                            }}
                            onDragEnd={() => setDragIndex(null)}
                            className={`rounded-xl border bg-bg text-sm transition ${
                              dragIndex === index
                                ? "border-brand opacity-60"
                                : "border-line"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 px-3 py-2">
                              <span className="flex min-w-0 items-center gap-2.5">
                                {part !== "footer" && (
                                  <span
                                    aria-hidden="true"
                                    className="cursor-grab select-none text-muted active:cursor-grabbing"
                                  >
                                    <svg
                                      viewBox="0 0 16 16"
                                      className="size-4"
                                      fill="currentColor"
                                    >
                                      <circle cx="5" cy="4" r="1.3" />
                                      <circle cx="11" cy="4" r="1.3" />
                                      <circle cx="5" cy="8" r="1.3" />
                                      <circle cx="11" cy="8" r="1.3" />
                                      <circle cx="5" cy="12" r="1.3" />
                                      <circle cx="11" cy="12" r="1.3" />
                                    </svg>
                                  </span>
                                )}
                                <input
                                  type="checkbox"
                                  aria-label={`Tampilkan ${label.toLowerCase()}`}
                                  checked={checked}
                                  onChange={(e) => setChecked(e.target.checked)}
                                  className="size-4 cursor-pointer accent-brand"
                                />
                                <span className="truncate">{label}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1">
                                {customizable && (
                                  <button
                                    type="button"
                                    aria-expanded={expanded}
                                    onClick={() =>
                                      setExpandedTextPart(
                                        expanded ? null : part,
                                      )
                                    }
                                    className="cursor-pointer rounded-lg border border-line px-2 py-0.5 text-xs text-muted transition hover:bg-surface-2 hover:text-fg"
                                  >
                                    {expanded ? "Tutup teks" : "Edit teks"}
                                  </button>
                                )}
                                {part !== "footer" && (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Naikkan ${label}`}
                                      disabled={index === 0}
                                      onClick={() => movePart(index, -1)}
                                      className="cursor-pointer rounded-lg border border-line px-2 py-0.5 text-xs text-muted transition hover:bg-surface-2 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      ↑
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Turunkan ${label}`}
                                      disabled={
                                        index === receiptOrder.length - 1 ||
                                        (index === receiptOrder.length - 2 &&
                                          receiptOrder[receiptOrder.length - 1] ===
                                            "footer")
                                      }
                                      onClick={() => movePart(index, 1)}
                                      className="cursor-pointer rounded-lg border border-line px-2 py-0.5 text-xs text-muted transition hover:bg-surface-2 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      ↓
                                    </button>
                                  </>
                                )}
                              </span>
                            </div>
                            {customizable && expanded && (
                              <div className="border-t border-line p-3">
                                <label className="block">
                                  <span className="mb-1.5 block text-xs font-medium text-muted">
                                    {textLabel}
                                  </span>
                                  <textarea
                                    rows={2}
                                    maxLength={200}
                                    value={textValue}
                                    onChange={(e) => {
                                      setTextValue(e.target.value);
                                      clearMessage();
                                    }}
                                    placeholder={textPlaceholder}
                                    className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                                  />
                                </label>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>

                <ReceiptPreview
                  siteName={name}
                  description={description}
                  address={address}
                  phone={phone}
                  npwp={npwp}
                  header={receiptHeader}
                  footer={receiptFooter}
                  showName={receiptShowName}
                  showDescription={receiptShowDescription}
                  showAddress={receiptShowAddress}
                  showPhone={receiptShowPhone}
                  showNpwp={receiptShowNpwp}
                  showHeader={receiptShowHeader}
                  showFooter={receiptShowFooter}
                  showLogo={receiptShowLogo}
                  iconUrl={iconPreview}
                  taxPercent={Number(taxInput || 0)}
                  cashierName={userName}
                  paymentMethodName={
                    paymentMethods.find((m) => m.isCash)?.name.trim() ||
                    paymentMethods[0]?.name.trim() ||
                    "Tunai"
                  }
                  order={receiptOrder}
                />
              </div>
            </section>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
          >
            {error}
          </p>
        )}
      </form>

      {methodToDelete !== null && (
        <Modal
          open={methodToDelete !== null}
          onClose={() => setMethodToDelete(null)}
          title="Hapus metode pembayaran"
          size="md"
        >
            <p className="mt-2 text-sm text-muted">
              Hapus metode &ldquo;{paymentMethods[methodToDelete]?.name ||
                "tanpa nama"}
              &rdquo;? Tindakan ini tidak bisa dibatalkan.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMethodToDelete(null)}
                disabled={pending}
                className="cursor-pointer rounded-xl border border-line px-4 py-2.5 text-sm font-medium transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (methodToDelete === null) return;
                  removeMethod(methodToDelete);
                  setMethodToDelete(null);
                }}
                disabled={pending}
                className="cursor-pointer rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Hapus
              </button>
            </div>
        </Modal>
      )}
    </div>
  );
}

function ReceiptPreview({
  siteName,
  description,
  address,
  phone,
  npwp,
  header,
  footer,
  showName,
  showDescription,
  showAddress,
  showPhone,
  showNpwp,
  showHeader,
  showFooter,
  showLogo,
  iconUrl,
  taxPercent,
  cashierName,
  paymentMethodName,
  order,
}: {
  siteName: string;
  description: string;
  address: string;
  phone: string;
  npwp: string;
  header: string;
  footer: string;
  showName: boolean;
  showDescription: boolean;
  showAddress: boolean;
  showPhone: boolean;
  showNpwp: boolean;
  showHeader: boolean;
  showFooter: boolean;
  showLogo: boolean;
  iconUrl: string | null;
  taxPercent: number;
  cashierName: string;
  paymentMethodName: string;
  order: ReceiptPart[];
}) {
  const sampleSubtotal = 20000;
  const safePercent =
    Number.isFinite(taxPercent) && taxPercent > 0
      ? Math.min(taxPercent, 100)
      : 0;
  const sampleTax = Math.round((sampleSubtotal * safePercent) / 100);
  const total = sampleSubtotal + sampleTax;

  const draftSettings: SiteSettings = {
    name: siteName,
    description,
    address,
    phone,
    npwp,
    hasFavicon: false,
    hasIcon: Boolean(iconUrl),
    taxRate: safePercent,
    paymentMethods: [],
    receiptHeader: header,
    receiptFooter: footer,
    receiptShowName: showName,
    receiptShowDescription: showDescription,
    receiptShowAddress: showAddress,
    receiptShowPhone: showPhone,
    receiptShowNpwp: showNpwp,
    receiptShowHeader: showHeader,
    receiptShowFooter: showFooter,
    receiptShowLogo: showLogo,
    receiptOrder: order,
    updatedAt: 0,
  };

  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-4 lg:sticky lg:top-24 lg:self-start">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        Contoh tampilan resi
      </p>
      <div className="mx-auto mt-3">
        <ReceiptView
          settings={draftSettings}
          iconUrl={iconUrl}
          invoiceNo="INV-20261221-0005"
          date="19 Desember 2026 10:00"
          paymentMethod={paymentMethodName}
          cashierName={cashierName}
          items={[
            {
              name: "Contoh produk",
              qty: 2,
              price: sampleSubtotal / 2,
              lineTotal: sampleSubtotal,
            },
          ]}
          subtotal={sampleSubtotal}
          taxRate={safePercent}
          tax={sampleTax}
          total={total}
          paid={total}
          change={0}
        />
      </div>
    </div>
  );
}

function ImageField({
  id,
  label,
  preview,
  pickedName,
  canRemove,
  disabled,
  onPick,
  onRemove,
}: {
  id: string;
  label: string;
  preview: string | null;
  pickedName: string | null;
  canRemove: boolean;
  disabled: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex gap-4 rounded-xl border border-line bg-bg p-4">
      <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-surface">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt={`Pratinjau ${label}`}
            className="size-full object-contain p-1.5"
          />
        ) : (
          <span className="text-[11px] text-muted">Kosong</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            id={id}
            type="file"
            accept=".png,image/png"
            disabled={disabled}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onPick(file);
            }}
            className="peer sr-only"
          />
          <label
            htmlFor={id}
            className={`cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium transition hover:border-brand hover:text-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${
              disabled ? "pointer-events-none opacity-50" : ""
            }`}
          >
            {preview ? "Ganti gambar" : "Pilih gambar"}
          </label>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              disabled={disabled}
              className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
            >
              Hapus
            </button>
          )}
        </div>

        {pickedName && (
          <p className="mt-2 truncate text-xs text-muted" title={pickedName}>
            Dipilih: {pickedName}
          </p>
        )}
      </div>
    </div>
  );
}
