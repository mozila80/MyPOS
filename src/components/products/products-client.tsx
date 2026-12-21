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
import { formatDateTime, formatRupiah } from "@/lib/format";
import type { Category, Product } from "@/lib/types";

type FormState = {
  sku: string;
  name: string;
  category: string;
  price: string;
  stock: string;
};

const EMPTY_FORM: FormState = {
  sku: "",
  name: "",
  category: "Umum",
  price: "",
  stock: "0",
};

type SortKey = "sku" | "name" | "category" | "price" | "stock" | "updatedAt";
type SortDir = "asc" | "desc";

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
      if (sortKey === "price" || sortKey === "stock") {
        cmp = a[sortKey] - b[sortKey];
      } else if (sortKey === "updatedAt") {
        cmp = a.updatedAt.getTime() - b.updatedAt.getTime();
      } else {
        cmp = a[sortKey].localeCompare(b[sortKey], "id", { numeric: true });
      }
      if (cmp !== 0) return sortDir === "asc" ? cmp : -cmp;
      return a.name.localeCompare(b.name, "id", { numeric: true });
    });

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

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
      price: String(product.price),
      stock: String(product.stock),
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
    const input = {
      sku: form.sku,
      name: form.name,
      category: form.category,
      price: Number(form.price),
      stock: Number(form.stock),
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Produk</h1>
          <p className="mt-1 text-sm text-muted">
            Kelola daftar produk
          </p>
        </div>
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
            onChange={(e) => setQuery(e.target.value)}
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
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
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
                    label="Harga"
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
                {visibleProducts.map((product) => (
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
                    <td className="px-4 py-3 text-right tabular-nums">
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
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-xl"
          >
            <h2 id="product-modal-title" className="text-lg font-semibold">
              {editing ? "Edit produk" : "Tambah Produk"}
            </h2>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">SKU</span>
                <input
                  required
                  maxLength={60}
                  autoFocus
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="Masukkan SKU"
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 font-mono text-sm outline-none transition placeholder:font-sans placeholder:text-muted focus:border-brand"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Nama Produk
                </span>
                <input
                  required
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Masukkan Nama Produk"
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Kategori
                </span>
                <select
                  required
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className="w-full cursor-pointer rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition focus:border-brand"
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

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    Harga (Rp)
                  </span>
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
                    className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm tabular-nums outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">Stok</span>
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
                    className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm tabular-nums outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>
              </div>
            </div>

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
                onClick={closeModal}
                disabled={pending}
                className="cursor-pointer rounded-xl border border-line px-4 py-2.5 text-sm font-medium transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={pending}
                className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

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
