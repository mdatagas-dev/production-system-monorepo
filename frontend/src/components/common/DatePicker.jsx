"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import Field from "./Field";
import { CONTROL_BASE, CONTROL_SIZE, controlBorder } from "./Input";
import {
  MONTH_NAMES,
  WEEKDAY_NAMES,
  buildMonthGrid,
  formatDisplayDate,
  parseISODate,
  shiftMonth,
  todayISO,
  toISODate,
} from "@/lib/calendar.mjs";

/**
 * Date field with a custom calendar popup, replacing the unstyleable native
 * date control.
 *
 * Keeps a hidden native input holding the `YYYY-MM-DD` value so `FormData`
 * still submits it and `onChange` handlers keep working unchanged.
 */
export default function DatePicker({
  label,
  id,
  name,
  size = "md",
  error,
  hint,
  required = false,
  disabled = false,
  value,
  defaultValue,
  onChange,
  placeholder = "Pilih tanggal",
  min,
  max,
  fieldClassName = "",
  className = "",
  "aria-label": ariaLabel,
  ...props
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const dialogId = `${fieldId}-calendar`;

  const inputRef = useRef(null);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const currentValue = isControlled ? value : internalValue;

  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const reset = () => {
      if (!isControlled) setInternalValue(defaultValue ?? "");
      setIsOpen(false);
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [isControlled, defaultValue]);

  const selected = parseISODate(currentValue);
  const fallback = parseISODate(todayISO());
  const [view, setView] = useState(() => ({
    year: (selected ?? fallback).year,
    month: (selected ?? fallback).month,
  }));

  // Follow the value when it changes from outside while the popup is closed.
  useEffect(() => {
    if (isOpen || !selected) return;
    setView({ year: selected.year, month: selected.month });
  }, [currentValue, isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) close();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        close();
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, close]);

  const commit = (nextValue) => {
    if (!isControlled) setInternalValue(nextValue);

    const node = inputRef.current;
    if (node) {
      node.value = nextValue;
      onChange?.({ target: node, currentTarget: node, type: "change" });
    }
  };

  const isOutOfRange = (iso) => (min && iso < min) || (max && iso > max);

  const grid = buildMonthGrid(view.year, view.month);
  const today = todayISO();

  return (
    <Field
      id={fieldId}
      label={label}
      required={required}
      error={error}
      hint={hint}
      className={fieldClassName}
    >
      {({ id: controlId, describedBy, invalid }) => (
        <div className="relative" ref={containerRef}>
          {/* Real control: carries the value for FormData and validation. */}
          <input
            ref={inputRef}
            id={controlId}
            type="date"
            name={name}
            required={required}
            disabled={disabled}
            min={min}
            max={max}
            tabIndex={-1}
            aria-hidden="true"
            value={currentValue}
            onChange={(event) => {
              if (!isControlled) setInternalValue(event.target.value);
              onChange?.(event);
            }}
            className="sr-only pointer-events-none absolute"
            {...props}
          />

          <button
            ref={buttonRef}
            type="button"
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls={isOpen ? dialogId : undefined}
            aria-label={label ? undefined : ariaLabel}
            aria-labelledby={label ? `${controlId}-label` : undefined}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            onClick={() => setIsOpen((previous) => !previous)}
            className={[
              CONTROL_BASE,
              CONTROL_SIZE[size] ?? CONTROL_SIZE.md,
              controlBorder(invalid),
              "flex items-center justify-between gap-2 text-left",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className={selected ? "text-ink" : "text-ink-muted"}>
              {selected ? formatDisplayDate(currentValue) : placeholder}
            </span>
            <Calendar
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-ink-muted"
            />
          </button>

          {isOpen && (
            <div
              id={dialogId}
              role="dialog"
              aria-label={label ? `Kalender ${label}` : "Kalender"}
              className="absolute z-50 mt-1 w-[300px] rounded-[28px] bg-surface-container-high p-4 shadow-md"
            >
              <div className="mb-2 flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Bulan sebelumnya"
                  onClick={() =>
                    setView(shiftMonth(view.year, view.month, -1))
                  }
                  className="btn-touch-target flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                </button>

                <span
                  aria-live="polite"
                  className="text-[0.875rem] font-semibold text-ink"
                >
                  {MONTH_NAMES[view.month]} {view.year}
                </span>

                <button
                  type="button"
                  aria-label="Bulan berikutnya"
                  onClick={() => setView(shiftMonth(view.year, view.month, 1))}
                  className="btn-touch-target flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8"
                >
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {WEEKDAY_NAMES.map((weekday) => (
                  <div
                    key={weekday}
                    aria-hidden="true"
                    className="flex h-8 items-center justify-center text-[0.6875rem] font-semibold text-ink-muted"
                  >
                    {weekday}
                  </div>
                ))}

                {grid.map((day, index) => {
                  if (day === null) {
                    return <div key={`blank-${index}`} className="h-8" />;
                  }

                  const iso = toISODate(view.year, view.month, day);
                  const isSelected = iso === currentValue;
                  const isToday = iso === today;
                  const outOfRange = isOutOfRange(iso);

                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={outOfRange}
                      aria-pressed={isSelected}
                      aria-current={isToday ? "date" : undefined}
                      onClick={() => {
                        commit(iso);
                        close();
                        buttonRef.current?.focus();
                      }}
                      className={[
                        "flex h-10 items-center justify-center rounded-full text-[0.8125rem] transition-colors",
                        outOfRange
                          ? "cursor-not-allowed text-on-surface/38"
                          : "text-on-surface hover:bg-on-surface/8",
                        isSelected
                          ? "bg-primary font-medium text-on-primary hover:bg-on-primary-container"
                          : "",
                        isToday && !isSelected
                          ? "border border-primary font-medium text-primary"
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex justify-between border-t border-line pt-2">
                <button
                  type="button"
                  onClick={() => {
                    commit(today);
                    setView({
                      year: parseISODate(today).year,
                      month: parseISODate(today).month,
                    });
                    close();
                    buttonRef.current?.focus();
                  }}
                  className="text-[0.8125rem] font-medium text-primary hover:underline"
                >
                  Hari ini
                </button>

                {currentValue && !required && (
                  <button
                    type="button"
                    onClick={() => {
                      commit("");
                      close();
                      buttonRef.current?.focus();
                    }}
                    className="text-[0.8125rem] font-medium text-ink-soft hover:text-ink"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Field>
  );
}
