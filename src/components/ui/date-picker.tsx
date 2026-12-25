"use client";

import {
  useCallback,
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
const monthShortFormat = new Intl.DateTimeFormat("id-ID", { month: "short" });
const MONTHS = Array.from({ length: 12 }, (_, index) =>
  monthShortFormat.format(new Date(2024, index, 1)),
);

const YEARS_PER_PAGE = 12;
const POPUP_WIDTH = 288;
const POPUP_GAP = 8;
const VIEWPORT_MARGIN = 8;

const ICON_PATHS = {
  left: "m15 18-6-6 6-6",
  right: "m9 18 6-6-6-6",
  doubleLeft: "m11 17-5-5 5-5M18 17l-5-5 5-5",
  doubleRight: "m13 17 5-5-5-5M6 17l5-5-5-5",
} as const;

const NAV_BUTTON_CLASS =
  "grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 active:scale-95";
const TITLE_BUTTON_CLASS =
  "cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-semibold transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30";
const CELL_BASE_CLASS =
  "cursor-pointer rounded-lg text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 active:scale-95";
const CELL_ACTIVE_CLASS =
  "bg-brand font-semibold text-brand-fg shadow-sm shadow-brand/30 hover:bg-brand-hover";

type Panel = "days" | "months" | "years";

export function DatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
  label,
  variant = "field",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  variant?: "field" | "inline";
}) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>("days");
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
  const decadeStart =
    Math.floor(viewDate.getFullYear() / YEARS_PER_PAGE) * YEARS_PER_PAGE;

  const place = useCallback(() => {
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
          : Math.max(
              VIEWPORT_MARGIN,
              window.innerHeight - popupHeight - VIEWPORT_MARGIN,
            );
    }
    setCoords({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, panel, place]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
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
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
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

  const years = useMemo(
    () =>
      Array.from({ length: YEARS_PER_PAGE }, (_, index) => decadeStart + index),
    [decadeStart],
  );

  function togglePicker() {
    if (!open) {
      const base = selected ?? new Date();
      setViewDate(new Date(base.getFullYear(), base.getMonth(), 1));
      setPanel("days");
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

  function shiftYear(delta: number) {
    setViewDate(
      (current) =>
        new Date(current.getFullYear() + delta, current.getMonth(), 1),
    );
  }

  function pickMonth(month: number) {
    setViewDate((current) => new Date(current.getFullYear(), month, 1));
    setPanel("days");
  }

  function pickYear(year: number) {
    setViewDate((current) => new Date(year, current.getMonth(), 1));
    setPanel("months");
  }

  function pick(date: Date) {
    onChange(toISO(date));
    setOpen(false);
  }

  function clear() {
    onChange("");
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
        className={
          variant === "inline"
            ? `inline-flex cursor-pointer items-center gap-1.5 rounded-full border bg-surface px-3.5 py-1.5 text-sm font-medium transition hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 ${
                open ? "border-brand text-brand" : "border-line"
              }`
            : `flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-left text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 ${
                open ? "border-brand" : ""
              }`
        }
      >
        {label ? (
          <span className="min-w-0">
            <span className="block text-xs font-medium text-muted">
              {label}
            </span>
            <span
              className={`mt-0.5 block truncate ${selected ? "" : "text-muted"}`}
            >
              {selected ? formatDate(value) : placeholder}
            </span>
          </span>
        ) : (
          <span className={selected ? "" : "text-muted"}>
            {selected ? formatDate(value) : placeholder}
          </span>
        )}
        <CalendarIcon />
      </button>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label="Pilih tanggal"
            style={{ ...popupStyle, width: POPUP_WIDTH }}
            className="fixed z-[70] max-w-[calc(100vw-1rem)] rounded-2xl border border-line bg-surface p-3 shadow-2xl shadow-black/25"
          >
            {panel === "days" && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <ChevronButton
                    icon="left"
                    label="Bulan sebelumnya"
                    onClick={() => shiftMonth(-1)}
                  />
                  <button
                    type="button"
                    onClick={() => setPanel("months")}
                    aria-label="Pilih bulan dan tahun"
                    className={`${TITLE_BUTTON_CLASS} capitalize`}
                  >
                    {monthYearFormat.format(viewDate)}
                  </button>
                  <ChevronButton
                    icon="right"
                    label="Bulan berikutnya"
                    onClick={() => shiftMonth(1)}
                  />
                </div>

                <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {WEEKDAYS.map((day) => (
                    <span key={day} className="py-1">
                      {day}
                    </span>
                  ))}
                </div>

                <div className="mt-1 grid grid-cols-7 gap-1">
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
                        aria-label={formatDate(iso)}
                        aria-current={isToday ? "date" : undefined}
                        className={`grid h-9 w-full place-items-center tabular-nums ${CELL_BASE_CLASS} ${
                          isSelected
                            ? CELL_ACTIVE_CLASS
                            : isToday
                              ? "border border-brand/50 font-semibold text-brand hover:bg-brand-soft"
                              : "hover:bg-surface-2"
                        }`}
                      >
                        {date.getDate()}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {panel === "months" && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <ChevronButton
                    icon="left"
                    label="Tahun sebelumnya"
                    onClick={() => shiftYear(-1)}
                  />
                  <button
                    type="button"
                    onClick={() => setPanel("years")}
                    aria-label="Pilih tahun"
                    className={`${TITLE_BUTTON_CLASS} tabular-nums`}
                  >
                    {viewDate.getFullYear()}
                  </button>
                  <ChevronButton
                    icon="right"
                    label="Tahun berikutnya"
                    onClick={() => shiftYear(1)}
                  />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {MONTHS.map((month, index) => (
                    <button
                      key={month}
                      type="button"
                      onClick={() => pickMonth(index)}
                      aria-pressed={index === viewDate.getMonth()}
                      className={`h-10 ${CELL_BASE_CLASS} ${
                        index === viewDate.getMonth()
                          ? CELL_ACTIVE_CLASS
                          : "hover:bg-surface-2"
                      }`}
                    >
                      {month}
                    </button>
                  ))}
                </div>
              </>
            )}

            {panel === "years" && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <ChevronButton
                    icon="doubleLeft"
                    label="Tahun-tahun sebelumnya"
                    onClick={() => shiftYear(-YEARS_PER_PAGE)}
                  />
                  <p className="text-sm font-semibold tabular-nums">
                    {decadeStart} – {decadeStart + YEARS_PER_PAGE - 1}
                  </p>
                  <ChevronButton
                    icon="doubleRight"
                    label="Tahun-tahun berikutnya"
                    onClick={() => shiftYear(YEARS_PER_PAGE)}
                  />
                </div>

                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {years.map((year) => (
                    <button
                      key={year}
                      type="button"
                      onClick={() => pickYear(year)}
                      aria-pressed={year === viewDate.getFullYear()}
                      className={`h-9 tabular-nums ${CELL_BASE_CLASS} ${
                        year === viewDate.getFullYear()
                          ? CELL_ACTIVE_CLASS
                          : "hover:bg-surface-2"
                      }`}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
              <button
                type="button"
                onClick={() => pick(new Date())}
                className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              >
                Hari Ini
              </button>
              {value && (
                <button
                  type="button"
                  onClick={clear}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted transition hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/30"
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

function CalendarIcon() {
  return (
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
  );
}

function ChevronButton({
  icon,
  label,
  onClick,
}: {
  icon: keyof typeof ICON_PATHS;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={NAV_BUTTON_CLASS}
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
        <path d={ICON_PATHS[icon]} />
      </svg>
    </button>
  );
}
