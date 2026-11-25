"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Field from "./Field";

/**
 * Shared text input, matching the login form and the DataTable search box.
 *
 * Follows the MD3 outlined text field in DESIGN.md: 12px radius, 1px
 * `outline` border that becomes a 2px `primary` border on focus. Height is
 * 48px rather than the MD3 default of 56px — see CONTROL_SIZE.
 *
 * Avoids DaisyUI's `input` class, which the active theme restyles. Heights are
 * absolute px because this project sets `html { font-size: 106.25% }`, so a
 * rem-based height would overshoot the spec.
 */

export const CONTROL_BASE =
  "w-full bg-surface rounded-[12px] text-[0.875rem] text-on-surface " +
  "placeholder:text-on-surface-variant transition-colors focus:outline-none " +
  "disabled:bg-on-surface/4 disabled:text-on-surface/38 " +
  "disabled:border-on-surface/12 disabled:cursor-not-allowed";

// MD3 specifies 56px text fields, but that reads too tall against this app's
// dense production forms. 48px is the floor: it is the minimum touch target,
// so going lower would make the field harder to hit on the shop floor.
// `sm` stays compact for toolbars and table filters, where the control sits
// next to other small controls rather than in a form.
export const CONTROL_SIZE = {
  md: "h-[48px] px-4",
  sm: "h-[36px] px-3",
};

// Focus thickens the border to 2px. The inset ring keeps the box from
// reflowing, which a border-width change would otherwise cause.
export const controlBorder = (invalid) =>
  invalid
    ? "border border-error focus:border-error focus:ring-1 focus:ring-error focus:ring-inset"
    : "border border-outline focus:border-primary focus:ring-1 focus:ring-primary focus:ring-inset";

export default function Input({
  label,
  id,
  type = "text",
  size = "md",
  error,
  hint,
  required = false,
  fieldClassName = "",
  className = "",
  ...props
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";
  const resolvedType = isPassword && showPassword ? "text" : type;

  return (
    <Field
      id={inputId}
      label={label}
      required={required}
      error={error}
      hint={hint}
      className={fieldClassName}
    >
      {({ id: fieldId, describedBy, invalid }) => (
        <div className="relative">
          <input
            id={fieldId}
            type={resolvedType}
            required={required}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={[
              CONTROL_BASE,
              CONTROL_SIZE[size] ?? CONTROL_SIZE.md,
              controlBorder(invalid),
              isPassword ? "pr-12" : "",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
            {...props}
          />

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={
                showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
              }
              aria-pressed={showPassword}
              className="btn-touch-target !absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {showPassword ? (
                <Eye aria-hidden="true" className="h-5 w-5" />
              ) : (
                <EyeOff aria-hidden="true" className="h-5 w-5" />
              )}
            </button>
          )}
        </div>
      )}
    </Field>
  );
}
