"use client";

import Button from "@/components/common/Button";
import { Check } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import { useEffect, useRef } from "react";

function SuccessIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-8 w-8 shrink-0 stroke-current"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-12 w-12 shrink-0 stroke-current"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function SuccessToast({ message, lang }) {
  return (
    <div className="toast toast-top toast-center z-50 w-full max-w-xl p-4 motion-safe:animate-[scan-toast-in_180ms_ease-out]">
      <div
        aria-atomic="true"
        aria-live="polite"
        className="alert alert-success alert-soft gap-4 px-6 py-5 shadow-xl"
        role="status"
      >
        <SuccessIcon />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">{lang === "en" ? "Scan successful" : "Scan berhasil"}</h2>
          <p className="break-words text-base">{message}</p>
        </div>
      </div>
    </div>
  );
}

function ErrorDialog({ message, onDismiss, unknown, lang }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();

    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      aria-describedby="scan-error-description"
      aria-labelledby="scan-error-title"
      className="modal modal-bottom sm:modal-middle"
      onCancel={(event) => event.preventDefault()}
      ref={dialogRef}
      role="alertdialog"
    >
      <div className="modal-box rounded-[28px]">
        <h3 className="font-bold text-lg" id="scan-error-title">
          {unknown ? (lang === "en" ? "Scan result unknown" : "Hasil scan belum diketahui") : (lang === "en" ? "Scan failed" : "Scan gagal")}
        </h3>
        <div className="py-4 break-words" id="scan-error-description">
          {message.includes("\n") ? (
            <ul className="list-disc space-y-2 pl-5">
              {message.split("\n").map((error, index) => <li key={index}>{error}</li>)}
            </ul>
          ) : <p>{message}</p>}
        </div>
        <div className="modal-action">
          <form method="dialog">
            <Button
              autoFocus
              variant="primary"
              onClick={onDismiss}
            >
              {lang === "en" ? "OK" : "OK"}
            </Button>
          </form>
        </div>
      </div>
    </dialog>
  );
}

export default function ScanFeedback({ type, message, onDismiss }) {
  const { lang = "id" } =
    (typeof useLanguage === "function" ? useLanguage() : null) || {};

  if (!type || !message) return null;

  return type === "success" ? (
    <SuccessToast message={message} lang={lang} />
  ) : (
    <ErrorDialog message={message} onDismiss={onDismiss} unknown={type === "unknown"} lang={lang} />
  );
}
