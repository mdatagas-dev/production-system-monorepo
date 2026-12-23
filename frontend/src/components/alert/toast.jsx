"use client";

import { useEffect, useState } from "react";
import { Info, X } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";

export default function Toast({ text, type = "error", duration = 3000 }) {
  const [isVisible, setIsVisible] = useState(!!text);
  const [shouldRender, setShouldRender] = useState(!!text);
  const { lang } = useLanguage();

  useEffect(() => {
    if (text) {
      setShouldRender(true);
      setIsVisible(true);
      const timeout = setTimeout(() => {
        setIsVisible(false);
      }, duration);
      return () => clearTimeout(timeout);
    }
  }, [text, duration]);

  useEffect(() => {
    if (!isVisible) {
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isVisible]);

  if (!shouldRender || !text) return null;

  const baseStyles =
    "fixed bottom-4 right-4 z-50 max-w-xs sm:max-w-sm px-4 py-3 rounded-[6px] flex items-start gap-3 transition-all duration-300 ease-out bg-white border-l-4 shadow-lg border-y border-r border-slate-100";

  const typeStyles = {
    info: "border-l-primary-ink",
    error: "border-l-[#E5645E]",
    success: "border-l-[#16C2B8]",
    warning: "border-l-[#F0A23B]",
  };

  const iconColors = {
    error: "text-[#E5645E]",
    success: "text-[#16C2B8]",
    warning: "text-[#F0A23B]",
  };

  const animationClass = isVisible
    ? "translate-x-0 opacity-100"
    : "translate-x-full opacity-0";

  const titles = {
    info: lang === "en" ? "Info" : "Informasi",
    error: "Error",
    success: lang === "en" ? "Success" : "Sukses",
    warning: lang === "en" ? "Warning" : "Peringatan",
  };

  return (
    <div
      role={type === "info" ? "status" : "alert"}
      className={`${baseStyles} ${typeStyles[type]} ${animationClass}`}
      title={titles[type]}
    >
      <div className="flex gap-3 flex-1 items-start">
        <div className="shrink-0 pt-0.5">
          {type === "info" && <Info className="h-5 w-5 text-primary-ink" aria-hidden="true" />}
          {type === "error" && (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`h-5 w-5 stroke-current ${iconColors[type]}`}
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          )}
          {type === "success" && (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`h-5 w-5 stroke-current ${iconColors[type]}`}
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          )}
          {type === "warning" && (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`h-5 w-5 stroke-current ${iconColors[type]}`}
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          )}
        </div>
        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <span className="text-[0.75rem] font-bold uppercase opacity-70 text-[#161A26]">
            {titles[type]}
          </span>
          <span className="text-[0.875rem] font-medium text-[#161A26] break-words">
            {text}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsVisible(false)}
          className="text-gray-400 hover:text-gray-600 transition-colors shrink-0 -mr-1 -mt-0.5 p-1 rounded hover:bg-gray-100"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
