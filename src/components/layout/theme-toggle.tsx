"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();

  const isDark = mounted && resolvedTheme === "dark";
  const label = !mounted
    ? "Ganti tema"
    : isDark
      ? "Ganti ke mode terang"
      : "Ganti ke mode gelap";
  const tooltip = !mounted ? "Ganti tema" : isDark ? "Mode terang" : "Mode gelap";

  return (
    <button
      type="button"
      aria-label={label}
      title={tooltip}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="grid size-10 cursor-pointer place-items-center rounded-xl border border-line bg-surface text-fg transition hover:bg-surface-2"
    >
      {!mounted ? (
        <span className="size-5" />
      ) : isDark ? (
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
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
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
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}
