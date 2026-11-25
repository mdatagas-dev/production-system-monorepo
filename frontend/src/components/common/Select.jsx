"use client";

import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown, Check } from "lucide-react";
import Field from "./Field";
import { CONTROL_BASE, CONTROL_SIZE, controlBorder } from "./Input";
import { filterSelectOptions } from "@/lib/selectSearch.mjs";

/**
 * Custom dropdown replacing the native <select>, whose popup cannot be styled.
 *
 * Keeps a real <select> in the DOM (visually hidden) so that:
 *   - `new FormData(form)` still picks the value up — every form in this repo
 *     submits that way;
 *   - `onChange` still receives an event whose `target.value`/`target.name`
 *     behave as before, so existing handlers need no changes.
 *
 * Supports both controlled (`value`) and uncontrolled (`defaultValue`) use.
 */
/** Flatten an <option>'s children into plain text, without array commas. */
function optionText(node) {
  if (node === null || node === undefined || typeof node === "boolean")
    return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(optionText).join("");
  if (isValidElement(node)) return optionText(node.props?.children);
  return "";
}

export default function Select({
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
  placeholder = "Pilih...",
  searchable = false,
  searchPlaceholder = "Cari...",
  fieldClassName = "",
  className = "",
  "aria-label": ariaLabel,
  children,
  ...props
}) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const listboxId = `${selectId}-listbox`;

  const selectRef = useRef(null);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  // Set by keyboard/mouse paths that close the popup while focus is inside
  // the search field, so focus can be restored on the next render (the button
  // is unmounted at that point). Outside clicks never set it: focus must stay
  // on whatever the user clicked.
  const focusTriggerOnClose = useRef(false);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const currentValue = isControlled ? value : internalValue;

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  // Only meaningful when `searchable`; reset every time the popup closes.
  const [query, setQuery] = useState("");
  useEffect(() => {
    const form = selectRef.current?.form;
    if (!form) return;
    const reset = () => {
      if (!isControlled) setInternalValue(defaultValue ?? "");
      setQuery("");
      setIsOpen(false);
      setActiveIndex(-1);
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [isControlled, defaultValue]);
  // Trigger width captured at open time. A text input's intrinsic width
  // (~20ch) is wider than the fit-content trigger, so the open field would
  // visibly jump; freezing the measured width keeps it identical.
  const [openWidth, setOpenWidth] = useState(null);

  // Flatten <option> children into plain data so the popup can be rendered as
  // real elements rather than browser chrome. `label` stays plain text (used
  // for the hidden <select>, search matching and the ARIA label fallback);
  // `content` keeps the original children so callers can pass rich markup
  // (e.g. a badge next to the text) and have it rendered as-is.
  const options = useMemo(
    () =>
      Children.toArray(children)
        .filter((child) => child?.props && child.type === "option")
        .map((child) => ({
          value: child.props.value ?? "",
          label: optionText(child.props.children),
          content: child.props.children,
          disabled: Boolean(child.props.disabled),
        })),
    [children],
  );

  const selected = options.find((option) => option.value === currentValue);

  // With search enabled only the matching subset becomes listbox rows; the
  // hidden <select> and the trigger label always see the full option list.
  const visibleOptions = useMemo(
    () => (searchable ? filterSelectOptions(options, query) : options),
    [searchable, options, query],
  );

  const selectableIndexes = visibleOptions
    .map((option, index) => (option.disabled ? -1 : index))
    .filter((index) => index !== -1);

  const close = useCallback(() => {
    setIsOpen(false);
    setActiveIndex(-1);
    setQuery("");
    setOpenWidth(null);
  }, []);

  const commit = useCallback(
    (nextValue) => {
      if (!isControlled) setInternalValue(nextValue);

      // Drive the hidden <select> so FormData and onChange see a native event
      // target, matching what the previous native implementation provided.
      const node = selectRef.current;
      if (node) {
        node.value = nextValue;
        onChange?.({
          target: node,
          currentTarget: node,
          type: "change",
        });
      }
    },
    [isControlled, onChange],
  );

  const open = useCallback(() => {
    if (disabled) return;
    const currentIndex = visibleOptions.findIndex(
      (option) => option.value === currentValue && !option.disabled,
    );
    setActiveIndex(
      currentIndex >= 0 ? currentIndex : (selectableIndexes[0] ?? -1),
    );
    // Measure before the button is swapped for the input on the next render.
    setOpenWidth(buttonRef.current?.offsetWidth ?? null);
    setIsOpen(true);
  }, [disabled, visibleOptions, currentValue, selectableIndexes]);

  // Apply a search query and re-anchor the highlighted row to the first
  // selectable match, so Enter always picks a visible option.
  const applyQuery = useCallback(
    (nextQuery) => {
      setQuery(nextQuery);
      const nextVisible = searchable
        ? filterSelectOptions(options, nextQuery)
        : options;
      const firstSelectable = nextVisible.findIndex(
        (option) => !option.disabled,
      );
      setActiveIndex(firstSelectable === -1 ? -1 : firstSelectable);
    },
    [searchable, options],
  );

  // While open with search, the trigger itself is the search field; move
  // focus there as soon as it mounts.
  useEffect(() => {
    if (isOpen && searchable) searchRef.current?.focus();
  }, [isOpen, searchable]);

  // Closings that happened with focus inside the search field restore focus
  // to the trigger once it has remounted.
  useEffect(() => {
    if (isOpen || !focusTriggerOnClose.current) return;
    focusTriggerOnClose.current = false;
    buttonRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) close();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isOpen, close]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeIndex]);

  const step = (direction) => {
    if (!selectableIndexes.length) return;
    const position = selectableIndexes.indexOf(activeIndex);
    const nextPosition =
      position === -1
        ? 0
        : Math.min(
            Math.max(position + direction, 0),
            selectableIndexes.length - 1,
          );
    setActiveIndex(selectableIndexes[nextPosition]);
  };

  const handleKeyDown = (event) => {
    if (disabled) return;

    const inSearch = event.target === searchRef.current;
    const pickActive = () => {
      const active = visibleOptions[activeIndex];
      if (activeIndex < 0 || !active || active.disabled) return;
      commit(active.value);
      focusTriggerOnClose.current = true;
      close();
    };

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();
        if (!isOpen) {
          open();
          return;
        }
        step(event.key === "ArrowDown" ? 1 : -1);
        return;
      case "Enter":
        event.preventDefault();
        if (!isOpen) {
          open();
          return;
        }
        pickActive();
        return;
      case " ":
        // Inside the search box a space is text, not a shortcut.
        if (inSearch) return;
        event.preventDefault();
        if (!isOpen) {
          open();
          return;
        }
        pickActive();
        return;
      case "Escape":
        if (isOpen) {
          event.preventDefault();
          if (inSearch) focusTriggerOnClose.current = true;
          close();
        }
        return;
      case "Tab":
        // With focus in the search field, closing would unmount it and drop
        // focus on <body>; hand it to the trigger instead (one extra Tab).
        if (inSearch) {
          event.preventDefault();
          focusTriggerOnClose.current = true;
        }
        close();
        return;
      default:
    }

    // Type-to-search: pressing a printable key on the closed trigger opens the
    // popup with that character already in the query.
    if (
      searchable &&
      !isOpen &&
      event.key.length === 1 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      open();
      applyQuery(event.key);
    }
  };

  return (
    <Field
      id={selectId}
      label={label}
      required={required}
      error={error}
      hint={hint}
      className={fieldClassName}
    >
      {({ id: fieldId, describedBy, invalid }) => (
        <div className="relative" ref={containerRef}>
          {/* Real control: carries the value for FormData and native validation. */}
          <select
            ref={selectRef}
            id={fieldId}
            name={name}
            required={required}
            disabled={disabled}
            tabIndex={-1}
            aria-hidden="true"
            value={currentValue}
            onChange={(event) => {
              if (!isControlled) setInternalValue(event.target.value);
              onChange?.(event);
            }}
            className="sr-only pointer-events-none absolute"
            {...props}
          >
            <option value="" />
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          {isOpen && searchable ? (
            /* Open + searchable: the trigger itself becomes the search field,
               so typing happens directly in the select's own input. */
            <div
              onClick={() => searchRef.current?.focus()}
              style={openWidth !== null ? { width: openWidth } : undefined}
              className={[
                CONTROL_BASE,
                CONTROL_SIZE[size] ?? CONTROL_SIZE.md,
                controlBorder(invalid),
                "flex items-center justify-between gap-2",
                className,
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <input
                ref={searchRef}
                type="text"
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded="true"
                aria-controls={listboxId}
                aria-autocomplete="list"
                aria-activedescendant={
                  activeIndex >= 0
                    ? `${listboxId}-opt-${activeIndex}`
                    : undefined
                }
                aria-label={label ? undefined : ariaLabel}
                aria-labelledby={label ? `${fieldId}-label` : undefined}
                aria-describedby={describedBy}
                aria-invalid={invalid || undefined}
                autoComplete="off"
                value={query}
                onChange={(event) => applyQuery(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                className="w-full min-w-0 bg-transparent text-[0.875rem] leading-none text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
              <ChevronDown
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-ink-muted rotate-180"
              />
            </div>
          ) : (
            <button
              ref={buttonRef}
              type="button"
              role="combobox"
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              aria-controls={isOpen ? listboxId : undefined}
              aria-label={label ? undefined : ariaLabel}
              aria-labelledby={label ? `${fieldId}-label` : undefined}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              disabled={disabled}
              onClick={() => (isOpen ? close() : open())}
              onKeyDown={handleKeyDown}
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
              <span
                className={`flex min-w-0 items-center gap-2 truncate ${
                  selected ? "text-ink" : "text-ink-muted"
                }`}
              >
                {selected ? selected.content : placeholder}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          )}

          {isOpen && (
            <ul
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-label={label}
              className="absolute z-50 mt-1 max-h-60 min-w-full w-max overflow-y-auto rounded-[12px] bg-surface-container-high py-2 shadow-md"
            >
              {visibleOptions.length === 0 && (
                <li className="px-3 py-2 text-[0.875rem] text-ink-muted">
                  {options.length === 0
                    ? "Tidak ada pilihan"
                    : "Tidak ada hasil"}
                </li>
              )}

              {visibleOptions.map((option, index) => {
                const isSelected = option.value === currentValue;
                const isActive = index === activeIndex;

                return (
                  <li
                    key={`${option.value}-${index}`}
                    id={`${listboxId}-opt-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onMouseEnter={() =>
                      !option.disabled && setActiveIndex(index)
                    }
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (option.disabled) return;
                      commit(option.value);
                      focusTriggerOnClose.current = true;
                      close();
                    }}
                    className={[
                      "flex items-center justify-between gap-2 px-3 py-2 text-[0.875rem]",
                      option.disabled
                        ? "cursor-not-allowed text-ink-muted"
                        : "cursor-pointer text-ink",
                      isActive && !option.disabled ? "bg-subtle" : "",
                      isSelected ? "font-semibold" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      {option.content}
                    </span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-primary"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Field>
  );
}
