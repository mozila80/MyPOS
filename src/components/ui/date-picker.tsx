"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { formatDate } from "@/lib/format";

function toISO(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseISO(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

const monthYearFormat = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
});

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const POPUP_WIDTH = 288;
const POPUP_GAP = 8;
const VIEWPORT_MARGIN = 8;

export function DatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseISO(value);
  const [viewDate, setViewDate] = useState<Date>(() => {
    const base = selected ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );
  const todayISO = toISO(new Date());

  function place() {
    const button = buttonRef.current;
    const popup = popupRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const popupHeight = popup?.offsetHeight ?? 340;
    const left = Math.min(
      Math.max(VIEWPORT_MARGIN, rect.left),
      window.innerWidth - POPUP_WIDTH - VIEWPORT_MARGIN,
    );
    let top = rect.bottom + POPUP_GAP;
    if (top + popupHeight > window.innerHeight - VIEWPORT_MARGIN) {
      const above = rect.top - popupHeight - POPUP_GAP;
      top =
        above >= VIEWPORT_MARGIN
          ? above
          : Math.max(VIEWPORT_MARGIN, window.innerHeight - popupHeight - VIEWPORT_MARGIN);
    }
    setCoords({ top, left });
  }

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const days = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7; // Senin sebagai awal minggu
    const count = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = Array.from({ length: offset }, () => null);
    for (let day = 1; day <= count; day += 1) {
      cells.push(new Date(year, month, day));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewDate]);

  function togglePicker() {
    if (!open) {
      const base = selected ?? new Date();
      setViewDate(new Date(base.getFullYear(), base.getMonth(), 1));
      setCoords(null);
    }
    setOpen((current) => !current);
  }

  function shiftMonth(delta: number) {
    setViewDate(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + delta, 1),
    );
  }

  function pick(date: Date) {
    onChange(toISO(date));
    setOpen(false);
  }

  const popupStyle: CSSProperties = coords
    ? { top: coords.top, left: coords.left }
    : { top: -9999, left: -9999 };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={togglePicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-left text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 ${
          open ? "border-brand" : ""
        }`}
      >
        <span className={selected ? "" : "text-muted"}>
          {selected ? formatDate(value) : placeholder}
        </span>
        <svg
          viewBox="0 0 24 24"
          className="size-4 shrink-0 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label="Pilih tanggal"
            style={{ ...popupStyle, width: POPUP_WIDTH }}
            className="fixed z-[70] max-w-[calc(100vw-1rem)] rounded-2xl border border-line bg-surface p-3 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg"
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
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <p className="text-sm font-semibold capitalize">
                {monthYearFormat.format(viewDate)}
              </p>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg"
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
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>

            <div className="mt-2 grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
              {WEEKDAYS.map((day) => (
                <span key={day} className="py-1">
                  {day}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-0.5">
              {days.map((date, index) => {
                if (!date) return <span key={`empty-${index}`} />;
                const iso = toISO(date);
                const isSelected = iso === value;
                const isToday = iso === todayISO;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => pick(date)}
                    className={`grid size-9 cursor-pointer place-items-center rounded-lg text-sm tabular-nums transition ${
                      isSelected
                        ? "bg-brand font-semibold text-brand-fg"
                        : isToday
                          ? "border border-brand/50 font-medium text-brand hover:bg-surface-2"
                          : "hover:bg-surface-2"
                    }`}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
              <button
                type="button"
                onClick={() => pick(new Date())}
                className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-brand transition hover:bg-brand-soft"
              >
                Hari ini
              </button>
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-muted transition hover:bg-danger-soft hover:text-danger"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
