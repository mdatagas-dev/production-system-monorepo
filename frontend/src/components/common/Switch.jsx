"use client";

/**
 * Material Design 3 Switch component.
 * Replaces unstyled/broken checkbox toggles with an accessible, token-compliant switch.
 */
export default function Switch({
  checked = false,
  onChange,
  disabled = false,
  "aria-label": ariaLabel,
  className = "",
  size = "sm",
}) {
  const isSm = size === "sm";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40 disabled:cursor-not-allowed ${
        isSm ? "h-5 w-9" : "h-6 w-11"
      } ${
        checked
          ? "bg-primary border border-primary"
          : "bg-surface-container-highest border border-outline-variant hover:border-outline"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block rounded-full shadow-xs transition-all duration-200 ease-in-out ${
          isSm ? "h-4 w-4" : "h-5 w-5"
        } ${
          checked
            ? `${isSm ? "translate-x-4" : "translate-x-5"} bg-on-primary`
            : "translate-x-0 bg-outline"
        }`}
      />
    </button>
  );
}
