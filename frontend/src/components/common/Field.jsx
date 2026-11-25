"use client";

/**
 * Shared label + help/error wrapper for form controls.
 *
 * Keeps label association correct: pages across this repo used
 * `<label htmlFor="">`, which associates with nothing. Field always wires
 * htmlFor/id together and links the error text via aria-describedby.
 */
export default function Field({
  id,
  label,
  required = false,
  error,
  hint,
  className = "",
  children,
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label id={`${id}-label`} htmlFor={id} className="block mb-2">
          {/* MD3 Body small for field labels. */}
          <span className="text-[0.75rem] font-medium text-on-surface-variant">
            {label}
            {required && (
              <span className="text-error ml-1" aria-hidden="true">
                *
              </span>
            )}
          </span>
        </label>
      )}

      {children({ id, describedBy, invalid: Boolean(error) })}

      {/* MD3 helper text: Body small, 16px inset to align with field padding. */}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 px-4 text-[0.75rem] text-on-error-container"
        >
          {error}
        </p>
      ) : hint ? (
        <p
          id={`${id}-hint`}
          className="mt-1.5 px-4 text-[0.75rem] text-on-surface-variant"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
