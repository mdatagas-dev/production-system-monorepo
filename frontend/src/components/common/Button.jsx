"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import Tooltip from "./Tooltip";

/**
 * Shared button, following the Material Design 3 button specs in DESIGN.md.
 *
 * Colors come from MD3 role tokens (`bg-primary`, `text-on-primary`, ...).
 * The hex literals this file used to carry are gone: globals.css now binds
 * DaisyUI's theme variables to the same roles, so the `corporate` theme no
 * longer overrides the brand color.
 *
 * Heights stay in absolute px. This project sets `html { font-size: 106.25% }`,
 * so a rem-based `h-10` would render 42.5px instead of the 40px MD3 specifies.
 */

const BASE =
  "inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap " +
  "rounded-full transition-colors duration-200 ease-[cubic-bezier(0.2,0,0,1)] select-none " +
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary " +
  "disabled:cursor-not-allowed";

/**
 * MD3 variants. `primary`/`secondary`/`danger`/`ghost` keep their old names so
 * existing call sites and the src/components/btn/ wrappers keep working;
 * `tonal` and `elevated` are new.
 *
 * Disabled states follow MD3: 12% on-surface fill, 38% on-surface label.
 */
const VARIANT = {
  // Filled — primary action.
  primary:
    "text-on-primary bg-on-primary-container hover:bg-primary " +
    "disabled:bg-on-surface/12 disabled:text-on-surface/38",
  // Filled tonal — prominent secondary action.
  tonal:
    "text-on-secondary-container bg-secondary-container hover:bg-secondary-container/80 " +
    "disabled:bg-on-surface/12 disabled:text-on-surface/38",
  // Outlined — secondary action.
  secondary:
    "text-primary bg-transparent border border-outline hover:bg-primary/8 " +
    "disabled:border-on-surface/12 disabled:text-on-surface/38 disabled:hover:bg-transparent",
  // Elevated — for use over busy backgrounds.
  elevated:
    "text-primary bg-surface-container-low shadow-sm hover:bg-primary/8 " +
    "disabled:bg-on-surface/12 disabled:text-on-surface/38 disabled:shadow-none",
  // Filled, error role — destructive action.
  danger:
    "text-on-error bg-error hover:bg-on-error-container " +
    "disabled:bg-on-surface/12 disabled:text-on-surface/38",
  // Text — tertiary action.
  ghost:
    "text-primary bg-transparent hover:bg-primary/8 " +
    "disabled:text-on-surface/38 disabled:hover:bg-transparent",
};

// MD3 button height is 40px; `sm` keeps a compact 36px for table action rows.
// Horizontal padding is 24px, reduced to 16px when a leading icon is present.
const SIZE = {
  md: "h-[40px] text-[0.875rem]",
  sm: "h-[36px] text-[0.8125rem]",
};

const PADDING = {
  md: { withIcon: "pl-4 pr-6", textOnly: "px-6" },
  sm: { withIcon: "pl-3 pr-4", textOnly: "px-4" },
};

// Icon-only buttons stay square. Both sizes sit below the 48x48 touch target
// MD3 asks for, so a transparent ::after outset (see globals.css,
// .btn-touch-target) extends the hit area without enlarging the visual button.
const ICON_ONLY_SIZE = {
  md: "btn-touch-target h-[40px] w-[40px] p-0",
  sm: "btn-touch-target h-[36px] w-[36px] p-0",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  href,
  type = "button",
  icon: Icon,
  iconOnly = false,
  tooltip,
  isLoading = false,
  disabled = false,
  fullWidth = false,
  className = "",
  ...props
}) {
  // An icon-only button drops its children, so reuse them as the accessible
  // name unless the caller supplied one.
  const ariaLabel =
    props["aria-label"] ??
    (iconOnly && typeof children === "string" ? children : undefined);

  const resolvedSize = SIZE[size] ? size : "md";
  const hasLeadingIcon = Boolean(Icon) || isLoading;
  const padding = PADDING[resolvedSize];

  const classes = [
    BASE,
    VARIANT[variant] ?? VARIANT.primary,
    iconOnly ? ICON_ONLY_SIZE[resolvedSize] : SIZE[resolvedSize],
    iconOnly ? "" : hasLeadingIcon ? padding.withIcon : padding.textOnly,
    fullWidth ? "w-full" : iconOnly ? "" : "w-fit",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const iconPixels = size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]";

  const content = (
    <>
      {isLoading ? (
        <LoaderCircle
          aria-hidden="true"
          className={`${iconPixels} animate-spin`}
        />
      ) : (
        Icon && <Icon aria-hidden="true" className={iconPixels} />
      )}
      {!iconOnly && children}
    </>
  );

  // A disabled anchor is still focusable and is not announced as disabled, so
  // fall back to a real <button> whenever the control cannot be activated.
  const hint =
    tooltip ?? (iconOnly && typeof children === "string" ? children : undefined);

  const withTooltip = (node) =>
    hint ? <Tooltip label={hint}>{node}</Tooltip> : node;

  if (href && !disabled && !isLoading) {
    return withTooltip(
      <Link href={href} className={classes} {...props} aria-label={ariaLabel}>
        {content}
      </Link>,
    );
  }

  return withTooltip(
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={classes}
      {...props}
      aria-label={ariaLabel}
    >
      {content}
    </button>,
  );
}
