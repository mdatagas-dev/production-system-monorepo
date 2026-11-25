"use client";

import { useLanguage } from "@/hooks/useLanguage";

const TITLE_KEYS = {
  Dashboard: "sidebar.dashboard",
  User: "sidebar.user",
  "Auth Production": "sidebar.Auth_Production",
  Scanning: "sidebar.registscan",
  "Data Scan": "sidebar.datascan",
  "Log Rilis": "sidebar.changelog",
};

export function PageContainer({ title, actions, fill = false, children }) {
  let lang = "id";
  let t = (k, d) => d;
  try {
    const langContext = typeof useLanguage === "function" ? useLanguage() : null;
    if (langContext) {
      lang = langContext.lang || "id";
      t = langContext.t || t;
    }
  } catch {
    // SSR or outside context fallback
  }

  let resolvedTitle = title;
  if (typeof title === "string" && t) {
    if (TITLE_KEYS[title]) {
      resolvedTitle = t(TITLE_KEYS[title], title);
    } else if (title.startsWith("Detail ")) {
      const rest = title.slice(7);
      const translatedRest = TITLE_KEYS[rest] ? t(TITLE_KEYS[rest], rest) : rest;
      resolvedTitle = `${t("common.detail", "Detail")} ${translatedRest}`;
    } else if (title.startsWith("Tambah ")) {
      const rest = title.slice(7);
      const translatedRest = TITLE_KEYS[rest] ? t(TITLE_KEYS[rest], rest) : rest;
      resolvedTitle = `${t("common.create", "Tambah")} ${translatedRest}`;
    } else if (title.startsWith("Edit ")) {
      const rest = title.slice(5);
      if (rest.startsWith("Riwayat ")) {
        const subRest = rest.slice(8);
        const translatedSub = TITLE_KEYS[subRest]
          ? t(TITLE_KEYS[subRest], subRest)
          : subRest;
        resolvedTitle = `${t("common.edit", "Ubah")} ${t("dashboard.history", "Riwayat")} ${translatedSub}`;
      } else {
        const translatedRest = TITLE_KEYS[rest]
          ? t(TITLE_KEYS[rest], rest)
          : rest;
        resolvedTitle = `${t("common.edit", "Ubah")} ${translatedRest}`;
      }
    } else if (title.startsWith("Riwayat ")) {
      const rest = title.slice(8);
      const translatedRest = TITLE_KEYS[rest] ? t(TITLE_KEYS[rest], rest) : rest;
      resolvedTitle = `${t("dashboard.history", "Riwayat")} ${translatedRest}`;
    }
  }

  return (
    <div
      className={`flex w-full flex-col gap-4 ${fill ? "h-full min-h-0" : ""}`}
    >
      {(title || actions) && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          {resolvedTitle ? (
            <h1 className="text-2xl font-semibold text-ink">{resolvedTitle}</h1>
          ) : (
            <span />
          )}
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}
