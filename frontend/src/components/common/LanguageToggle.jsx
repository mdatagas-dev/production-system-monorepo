"use client";

import { useLanguage } from "@/hooks/useLanguage";

export default function LanguageToggle({ className = "" }) {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t("header.language", "Pilihan Bahasa")}
      className={`inline-flex h-9 items-center rounded-full border border-outline-variant bg-surface-container-low p-0.5 select-none ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang("id")}
        className={`flex h-7 min-w-[32px] items-center justify-center rounded-full px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
          lang === "id"
            ? "bg-primary text-on-primary shadow-xs"
            : "text-on-surface-variant hover:text-on-surface hover:bg-on-surface/8"
        }`}
        aria-pressed={lang === "id"}
        title="Bahasa Indonesia"
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`flex h-7 min-w-[32px] items-center justify-center rounded-full px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
          lang === "en"
            ? "bg-primary text-on-primary shadow-xs"
            : "text-on-surface-variant hover:text-on-surface hover:bg-on-surface/8"
        }`}
        aria-pressed={lang === "en"}
        title="English"
      >
        EN
      </button>
    </div>
  );
}
