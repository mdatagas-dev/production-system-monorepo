"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Tooltip for icon-only controls.
 *
 * Rendered into a portal with `position: fixed` on purpose: DataTable wraps its
 * table in `overflow-x-auto`, which computes to `overflow-y: auto` as well, so an
 * absolutely positioned tooltip inside a table cell would be clipped.
 *
 * Shows on hover and on keyboard focus, and closes on Escape, so the hint is not
 * mouse-only.
 */
export default function Tooltip({ label, children, placement = "top" }) {
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const tooltipId = useId();

  const show = useCallback(() => {
    const node = triggerRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    setCoords(
      placement === "right"
        ? { top: rect.top + rect.height / 2, left: rect.right + 8 }
        : {
            top: placement === "bottom" ? rect.bottom + 8 : rect.top - 8,
            left: rect.left + rect.width / 2,
          },
    );
  }, [placement]);

  const hide = useCallback(() => setCoords(null), []);

  useEffect(() => {
    if (!coords) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape") hide();
    };
    // The trigger can move under the tooltip while it is open (table scroll,
    // window resize), so close instead of leaving it stranded.
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [coords, hide]);

  if (!label) return children;

  return (
    <>
      <span
        ref={triggerRef}
        className={placement === "right" ? "flex w-full" : "inline-flex"}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocusCapture={show}
        onBlurCapture={hide}
      >
        {children}
      </span>

      {coords &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            role="tooltip"
            id={tooltipId}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              transform:
                placement === "right"
                  ? "translate(0, -50%)"
                  : placement === "bottom"
                    ? "translate(-50%, 0)"
                    : "translate(-50%, -100%)",
              borderRadius: "4px",
            }}
            className="pointer-events-none z-[100] whitespace-nowrap bg-inverse-surface px-2 py-1 text-[0.75rem] font-medium text-inverse-on-surface shadow-md"
          >
            {label}
          </span>,
          document.body,
        )}
    </>
  );
}
