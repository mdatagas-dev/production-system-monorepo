"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { CHANGELOG, CURRENT_APP_VERSION } from "@/lib/changelog";
import {
  Sparkles,
  ShieldAlert,
  Cpu,
  PlusCircle,
  ArrowUpCircle,
} from "lucide-react";

export function CurrentVersionBadge() {
  const { t } = useLanguage();
  return (
    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-soft text-primary-ink border border-primary/20 text-xs font-bold shrink-0">
      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
      <span>
        {t("changelog.version", "Versi")} {CURRENT_APP_VERSION}
      </span>
    </div>
  );
}

export default function ChangelogView() {
  const { lang, t } = useLanguage();

  const formatDate = (dateStr) => {
    try {
      const locale = lang === "en" ? "en-US" : "id-ID";
      return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  const getCategoryMeta = (cat) => {
    switch (cat) {
      case "security":
        return {
          label: t("changelog.categorySecurity", "Keamanan"),
          icon: ShieldAlert,
          className:
            "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
        };
      case "system":
        return {
          label: t("changelog.categorySystem", "Sistem"),
          icon: Cpu,
          className:
            "bg-primary-soft text-primary-ink border-primary/20",
        };
      case "feature":
        return {
          label: t("changelog.categoryFeature", "Fitur"),
          icon: PlusCircle,
          className:
            "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
        };
      case "improvement":
      default:
        return {
          label: t("changelog.categoryImprovement", "Peningkatan"),
          icon: ArrowUpCircle,
          className:
            "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
        };
    }
  };

  return (
    <div className="w-full space-y-4">
      <p className="text-xs md:text-sm text-ink-soft -mt-2 font-medium">
        {t(
          "changelog.subtitle",
          "Riwayat versi aplikasi, catatan pembaruan arsitektur sistem, peningkatan fitur, dan patch keamanan",
        )}
      </p>

      {/* Direct List of Cards (No Outer Card Wrapper) */}
      <ul className="space-y-4" aria-label={t("sidebar.changelog", "Log Rilis")}>
        {CHANGELOG.map((release) => {
          const isLatest = Boolean(release.isLatest);
          const summary = lang === "en" ? release.summaryEn : release.summaryId;

          return (
            <li
              key={release.version}
              className="bg-surface border border-line rounded-2xl p-5 md:p-6 shadow-xs"
            >
              {/* Release Header */}
              <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-line">
                <div className="flex items-center gap-3">
                  <span className="text-lg md:text-xl font-bold text-ink tracking-tight">
                    {release.version}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                      isLatest
                        ? "bg-primary-soft text-primary-ink border border-primary/20"
                        : "bg-subtle text-ink-muted border border-line"
                    }`}
                  >
                    {isLatest && <Sparkles className="w-3 h-3" aria-hidden="true" />}
                    {isLatest
                      ? t("changelog.badgeLatest", "Terkini")
                      : t("changelog.badgeArchived", "Arsip")}
                  </span>
                </div>
                <time
                  dateTime={release.date}
                  className="text-xs font-medium text-ink-soft"
                >
                  {t("changelog.releasedOn", "Dirilis pada")}{" "}
                  {formatDate(release.date)}
                </time>
              </header>

              {/* Release Summary */}
              {summary && (
                <p className="text-xs md:text-sm text-ink-soft leading-relaxed my-3 font-medium">
                  {summary}
                </p>
              )}

              {/* Release Items */}
              <ul
                className="space-y-2.5 mt-2"
                aria-label={`Detail rilis ${release.version}`}
              >
                {release.items.map((item, idx) => {
                  const meta = getCategoryMeta(item.category);
                  const Icon = meta.icon;
                  const itemText = lang === "en" ? item.textEn : item.textId;

                  return (
                    <li
                      key={idx}
                      className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3 text-xs md:text-sm text-ink"
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 sm:mt-0.5 ${meta.className}`}
                      >
                        <Icon className="w-3 h-3" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </span>
                      <span className="text-ink leading-relaxed">
                        {itemText}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
