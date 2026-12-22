"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  createProduct,
  deleteProduct,
  updateProduct,
} from "@/actions/products";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import {
  formatDate,
  formatDateTime,
  formatRupiah,
  todayJakarta,
} from "@/lib/format";
import type { Category, Product } from "@/lib/types";

type FormState = {
  sku: string;
  name: string;
  category: string;
  costPrice: string;
  price: string;
  stock: string;
  hasExpiry: boolean;
  expiredAt: string;
};

const EMPTY_FORM: FormState = {
  sku: "",
  name: "",
  category: "Umum",
  costPrice: "0",
  price: "",
  stock: "0",
  hasExpiry: false,
  expiredAt: "",
};

const inputClass =
  "w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20";
const labelClass = "mb-1.5 block text-sm font-medium";
const sectionLabelClass =
  "text-[11px] font-semibold uppercase tracking-wider text-muted";

type SortKey =
  | "sku"
  | "name"
  | "category"
  | "costPrice"
  | "price"
  | "stock"
  | "updatedAt";
type SortDir = "asc" | "desc";
const PAGE_SIZE = 10;

function SortHeader({
  label,
  sortKey,
  activeKey,
  dir,
  align = "left",
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  activeKey: SortKey;
  dir: SortDir;
  align?: "left" | "right";
  onSort: (key: SortKey) => void;
}) {
  const active = activeKey === sortKey;
  const arrow = active ? (dir === "asc" ? "↑" : "↓") : "↕";
  return (
    <th
      className={`px-4 py-3 font-medium ${align === "right" ? "text-right" : "text-left"}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex cursor-pointer items-center gap-1 uppercase tracking-wide transition hover:text-fg ${
          active ? "text-fg" : ""
        }`}
      >
        {label}
        <span aria-hidden="true" className="text-[10px]">
          {arrow}
        </span>
      </button>
    </th>
  );
}

export function ProductsClient({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const [pending, startTransition] = useTransition();

  const q = query.trim().toLowerCase();
  const visibleProducts = products
    .filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      let cmp = 0;
      if (sortKey === "costPrice" || sortKey === "price" || sortKey === "stock") {
        cmp = a[sortKey] - b[sortKey];
      } else if (sortKey === "updatedAt") {
        cmp = a.updatedAt.getTime() - b.updatedAt.getTime();
      } else {
        cmp = a[sortKey].localeCompare(b[sortKey], "id", { numeric: true });
      }
      if (cmp !== 0) return sortDir === "asc" ? cmp : -cmp;
      return a.name.localeCompare(b.name, "id", { numeric: true });
    });

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedProducts = visibleProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  function toggleSort(key: SortKey) {
    setPage(1);
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const today = todayJakarta();
  const categoryNames = categories.map((c) => c.name);
  if (form.category && !categoryNames.includes(form.category)) {
    categoryNames.push(form.category);
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      costPrice: String(product.costPrice),
      price: String(product.price),
      stock: String(product.stock),
      hasExpiry: product.expiredAt !== null,
      expiredAt: product.expiredAt ?? "",
    });
    setError(null);
    setOpen(true);
  }

  function closeModal() {
    if (pending) return;
    setOpen(false);
    setError(null);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (form.hasExpiry && !form.expiredAt) {
      setError("Tanggal kadaluarsa wajib diisi.");
      return;
    }
    const input = {
      sku: form.sku,
      name: form.name,
      category: form.category,
      costPrice: Number(form.costPrice),
      price: Number(form.price),
      stock: Number(form.stock),
      expiredAt: form.hasExpiry && form.expiredAt ? form.expiredAt : null,
    };
    startTransition(async () => {
      const res = editing
        ? await updateProduct(editing.id, input)
        : await createProduct(input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  function handleDelete(product: Product) {
    setActionError(null);
    setDeleteError(null);
    setDeleting(product);
  }

  function closeDeleteDialog() {
    if (pending) return;
    setDeleting(null);
    setDeleteError(null);
  }

  function confirmDelete() {
    if (!deleting) return;
    setDeleteError(null);
    startTransition(async () => {
      const res = await deleteProduct(deleting.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      setDeleting(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Produk</h1>
        <button
          type="button"
          onClick={openCreate}
          className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
        >
          + Tambah Produk
        </button>
      </div>

      {actionError && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {actionError}
        </p>
      )}

      {products.length > 0 && (
        <label className="relative block max-w-sm">
          <span className="sr-only">Cari Produk atau SKU</span>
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
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand"
          />
        </label>
      )}

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm text-muted">
            Belum ada produk. Klik &ldquo;Tambah Produk&rdquo; untuk mulai.
          </p>
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm text-muted">
            Produk dengan kata kunci &ldquo;{query.trim()}&rdquo; tidak
            ditemukan.
          </p>
        </div>
      ) : (
        <>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead>
                <tr className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                  <SortHeader
                    label="SKU"
                    sortKey="sku"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                  <SortHeader
                    label="Produk"
                    sortKey="name"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                  <SortHeader
                    label="Harga Beli"
                    sortKey="costPrice"
                    activeKey={sortKey}
                    dir={sortDir}
                    align="right"
                    onSort={toggleSort}
                  />
                  <SortHeader
                    label="Harga Jual"
                    sortKey="price"
                    activeKey={sortKey}
                    dir={sortDir}
                    align="right"
                    onSort={toggleSort}
                  />
                  <SortHeader
                    label="Stok"
                    sortKey="stock"
                    activeKey={sortKey}
                    dir={sortDir}
                    align="right"
                    onSort={toggleSort}
                  />
                  <th className="px-4 py-3 text-left font-medium">
                    Kadaluarsa
                  </th>
                  <SortHeader
                    label="Terakhir diupdate"
                    sortKey="updatedAt"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pagedProducts.map((product) => (
                  <tr key={product.id} className="border-t border-line">
                    <td className="px-4 py-3 font-mono text-xs">
                      {product.sku || <span className="text-muted">-</span>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{product.name}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {product.category}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted">
                      {formatRupiah(product.costPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {formatRupiah(product.price)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
                          product.stock <= 0
                            ? "bg-danger-soft text-danger"
                            : product.stock <= 5
                              ? "bg-warn-soft text-warn"
                              : "bg-surface-2 text-muted"
                        }`}
                      >
                        {product.stock}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">
                      {product.expiredAt ? (
                        <span
                          className={
                            product.expiredAt < today
                              ? "font-medium text-danger"
                              : "text-muted"
                          }
                        >
                          {formatDate(product.expiredAt)}
                        </span>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                      {formatDateTime(product.updatedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(product)}
                          className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition hover:border-brand hover:text-brand"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          disabled={pending}
                          className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition hover:border-danger hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <Pagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={visibleProducts.length}
          itemLabel="produk"
          onPageChange={setPage}
        />
        </>
      )}

      <Modal
        open={open}
        onClose={closeModal}
        title={editing ? "Edit Produk" : "Tambah Produk"}
        size="lg"
        pending={pending}
        footer={
          <>
            <button
              type="button"
              onClick={closeModal}
              disabled={pending}
              className="cursor-pointer rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="product-form"
              disabled={pending}
              className="min-w-24 cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg shadow-sm transition hover:bg-brand-hover hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-4">
                <p className={sectionLabelClass}>Informasi Produk</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>SKU</span>
                    <input
                      required
                      maxLength={60}
                      autoFocus
                      value={form.sku}
                      onChange={(e) =>
                        setForm({ ...form, sku: e.target.value })
                      }
                      placeholder="Masukkan SKU"
                      className={`${inputClass} font-mono placeholder:font-sans`}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Nama Produk</span>
                    <input
                      required
                      maxLength={120}
                      value={form.name}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                      placeholder="Masukkan Nama Produk"
                      className={inputClass}
                    />
                  </label>
                </div>
                <label className="block">
                  <span className={labelClass}>Kategori</span>
                  <select
                    required
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className={`${inputClass} cursor-pointer`}
                  >
                    {categoryNames.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1.5 block text-xs text-muted">
                    Tambah atau ubah kategori di halaman{" "}
                    <Link
                      href="/categories"
                      className="font-medium text-brand hover:underline"
                    >
                      Kategori
                    </Link>
                    .
                  </span>
                </label>
              </div>

              <div className="space-y-4 border-t border-line pt-5">
                <p className={sectionLabelClass}>Harga &amp; Stok</p>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className={labelClass}>Harga Beli</span>
                    <input
                      required
                      type="number"
                      min={0}
                      step={500}
                      inputMode="numeric"
                      value={form.costPrice}
                      onChange={(e) =>
                        setForm({ ...form, costPrice: e.target.value })
                      }
                      placeholder="0"
                      className={`${inputClass} tabular-nums`}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Harga Jual</span>
                    <input
                      required
                      type="number"
                      min={0}
                      step={500}
                      inputMode="numeric"
                      value={form.price}
                      onChange={(e) =>
                        setForm({ ...form, price: e.target.value })
                      }
                      placeholder="0"
                      className={`${inputClass} tabular-nums`}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Stok</span>
                    <input
                      required
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={form.stock}
                      onChange={(e) =>
                        setForm({ ...form, stock: e.target.value })
                      }
                      placeholder="0"
                      className={`${inputClass} tabular-nums`}
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-3 border-t border-line pt-5">
                <p className={sectionLabelClass}>Kadaluarsa</p>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-bg p-3.5 transition hover:border-brand/60">
                  <input
                    type="checkbox"
                    checked={form.hasExpiry}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        hasExpiry: e.target.checked,
                        expiredAt: e.target.checked ? form.expiredAt : "",
                      })
                    }
                    className="peer sr-only"
                  />
                  <span className="mt-px grid size-5 shrink-0 place-items-center rounded-md border border-line bg-surface text-brand-fg transition peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand/30 [&_svg]:opacity-0 peer-checked:[&_svg]:opacity-100">
                    <svg
                      viewBox="0 0 24 24"
                      className="size-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 13l4 4 10-10" />
                    </svg>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">
                      Barang ini memiliki tanggal kadaluarsa
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      Aktifkan untuk mengisi tanggal expired produk.
                    </span>
                  </span>
                </label>
                {form.hasExpiry && (
                  <div>
                    <p className={labelClass}>Tanggal Kadaluarsa</p>
                    <DatePicker
                      value={form.expiredAt}
                      onChange={(expiredAt) =>
                        setForm({ ...form, expiredAt })
                      }
                      placeholder="Pilih tanggal kadaluarsa"
                    />
                  </div>
                )}
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
                >
                  {error}
                </p>
              )}
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus produk"
        message={`Hapus produk "${deleting?.name ?? ""}"? Tindakan ini tidak bisa dibatalkan.`}
        pending={pending}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeDeleteDialog}
      />
    </div>
  );
}
