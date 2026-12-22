"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  createCategory,
  deleteCategory,
  renameCategory,
} from "@/actions/categories";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import type { Category, CategoryInput } from "@/lib/types";

const PAGE_SIZE = 10;

export function CategoriesClient({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pending, startTransition] = useTransition();

  const q = query.trim().toLowerCase();
  const visibleCategories = categories.filter(
    (category) => !q || category.name.toLowerCase().includes(q),
  );
  const totalPages = Math.max(
    1,
    Math.ceil(visibleCategories.length / PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const pagedCategories = visibleCategories.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );


  function openCreate() {
    setEditing(null);
    setName("");
    setError(null);
    setOpen(true);
  }

  function openEdit(category: Category) {
    setEditing(category);
    setName(category.name);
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
    const input: CategoryInput = { name };
    startTransition(async () => {
      const res = editing
        ? await renameCategory(editing.id, input)
        : await createCategory(input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  function handleDelete(category: Category) {
    setActionError(null);
    setDeleteError(null);
    setDeleting(category);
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
      const res = await deleteCategory(deleting.id);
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
        <h1 className="page-title">Kategori</h1>
        <button
          type="button"
          onClick={openCreate}
          className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
        >
          + Tambah Kategori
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

      {categories.length > 0 && (
        <label className="relative block max-w-sm">
          <span className="sr-only">Cari Kategori</span>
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
            placeholder="Cari Kategori"
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-brand"
          />
        </label>
      )}

      {categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm text-muted">
            Belum ada kategori. Klik &ldquo;Tambah Kategori&rdquo; untuk mulai.
          </p>
        </div>
      ) : visibleCategories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm text-muted">
            Kategori dengan kata kunci &ldquo;{query.trim()}&rdquo; tidak
            ditemukan.
          </p>
        </div>
      ) : (
        <>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Nama Kategori</th>
                  <th className="px-4 py-3 text-right font-medium">
                    Jumlah produk
                  </th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pagedCategories.map((category) => (
                  <tr key={category.id} className="border-t border-line">
                    <td className="px-4 py-3 font-medium">{category.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {category.productCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(category)}
                          className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition hover:border-brand hover:text-brand"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(category)}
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
          total={visibleCategories.length}
          itemLabel="kategori"
          onPageChange={setPage}
        />
        </>
      )}

      <Modal
        open={open}
        onClose={closeModal}
        title={editing ? "Edit Kategori" : "Tambah Kategori"}
        size="md"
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
              form="category-form"
              disabled={pending}
              className="min-w-24 cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg shadow-sm transition hover:bg-brand-hover hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        <form
          id="category-form"
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Nama Kategori
            </span>
            <input
              required
              maxLength={60}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masukkan Nama Kategori"
              className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            {editing && (
              <span className="mt-1.5 block text-xs text-muted">
                Nama baru juga dipakai oleh semua produk di kategori ini.
              </span>
            )}
          </label>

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
        title="Hapus kategori"
        message={`Hapus kategori "${deleting?.name ?? ""}"? Tindakan ini tidak bisa dibatalkan.`}
        pending={pending}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeDeleteDialog}
      />
    </div>
  );
}
