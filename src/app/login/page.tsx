import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { brandingUrl } from "@/lib/branding";
import { getSettings } from "@/lib/queries";
import { countUsers } from "@/lib/users";

export const dynamic = "force-dynamic";

export default async function LoginPage(props: PageProps<"/login">) {
  const session = await getSession();
  if (session) redirect("/");

  const [{ error, next }, settings] = await Promise.all([
    props.searchParams,
    getSettings(),
  ]);
  const nextValue = typeof next === "string" ? next : "";
  const configured = (await countUsers().catch(() => 0)) > 0;
  const iconUrl = settings.hasIcon ? brandingUrl("icon", settings) : null;

  return (
    <div className="mx-auto flex max-w-sm flex-col justify-center py-10">
      <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          {iconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={iconUrl}
              alt=""
              className="size-11 rounded-xl object-cover"
            />
          ) : (
            <span className="grid size-11 place-items-center rounded-xl bg-brand text-base font-bold text-brand-fg">
              {(settings.name.trim().charAt(0) || "P").toUpperCase()}
            </span>
          )}
          <h1 className="mt-3 text-xl font-semibold tracking-tight">
            {settings.name}
          </h1>
          <p className="mt-1 text-sm text-muted">{settings.description}</p>
        </div>

        {!configured && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
          >
            Belum ada user. Impor file db/schema.sql ke database MySQL untuk
            membuat user admin dan kasir contoh.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
          >
            Username atau password salah.
          </p>
        )}

        <form method="post" action="/api/login" className="mt-6 space-y-4">
          {nextValue && <input type="hidden" name="next" value={nextValue} />}
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Username</span>
            <input
              name="username"
              required
              autoFocus
              autoComplete="username"
              maxLength={120}
              className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Password</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              maxLength={200}
              className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted focus:border-brand"
            />
          </label>
          <button
            type="submit"
            className="w-full cursor-pointer rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover"
          >
            Masuk
          </button>
        </form>
      </div>
    </div>
  );
}
