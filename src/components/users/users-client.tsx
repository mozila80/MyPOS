"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createUser, deleteUser, updateUser } from "@/actions/users";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  ROLE_LABELS,
  type User,
  type UserInput,
  type UserRole,
} from "@/lib/types";

export function UsersClient({ users }: { users: User[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<UserRole>("kasir");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openCreate() {
    setEditing(null);
    setName("");
    setUsername("");
    setRole("kasir");
    setPassword("");
    setError(null);
    setOpen(true);
  }

  function openEdit(user: User) {
    setEditing(user);
    setName(user.name);
    setUsername(user.username);
    setRole(user.role);
    setPassword("");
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
    const input: UserInput = { name, username, role, password };
    startTransition(async () => {
      const res = editing
        ? await updateUser(editing.id, input)
        : await createUser(input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  function handleDelete(user: User) {
    setActionError(null);
    setDeleteError(null);
    setDeleting(user);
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
      const res = await deleteUser(deleting.id);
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
          <h1 className="text-2xl font-semibold tracking-tight">Pengguna</h1>
          <p className="mt-1 text-sm text-muted">
            Kelola akun Administrator dan Kasir.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
        >
          + Tambah Pengguna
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

      {users.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm text-muted">Belum ada pengguna.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Nama</th>
                  <th className="px-4 py-3 font-medium">Username</th>
                  <th className="px-4 py-3 font-medium">Level</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-t border-line">
                    <td className="px-4 py-3 font-medium">{user.name}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {user.username}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                        {ROLE_LABELS[user.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(user)}
                          className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-medium transition hover:border-brand hover:text-brand"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(user)}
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
          aria-labelledby="user-modal-title"
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-xl"
          >
            <h2 id="user-modal-title" className="text-lg font-semibold">
              {editing ? "Edit Pengguna" : "Tambah Pengguna"}
            </h2>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Nama</span>
                <input
                  required
                  maxLength={120}
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masukkan Nama"
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Username
                </span>
                <input
                  required
                  minLength={3}
                  maxLength={60}
                  autoComplete="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan Username"
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Level</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition focus:border-brand"
                >
                  <option value="kasir">Kasir</option>
                  <option value="admin">Administrator</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">
                  Password
                </span>
                <input
                  type="password"
                  required={!editing}
                  minLength={editing ? undefined : 6}
                  maxLength={200}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    editing
                      ? "Masukkan Password Baru"
                      : "Masukkan Password (min. 6 karakter)"
                  }
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
                />
              </label>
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
        title="Hapus pengguna"
        message={`Hapus pengguna "${deleting?.name ?? ""}"? Tindakan ini tidak bisa dibatalkan.`}
        pending={pending}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeDeleteDialog}
      />
    </div>
  );
}
