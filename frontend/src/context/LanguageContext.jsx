"use client";
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getTranslation } from "@/lib/i18n";

const LanguageContext = createContext({
  lang: "id",
  setLang: () => {},
  toggleLang: () => {},
  t: (path, fallback) => getTranslation("id", path, fallback),
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("id");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("lang");
      if (stored === "en" || stored === "id") {
        setLangState(stored);
        document.documentElement.lang = stored;
      }
    } catch (e) {}
  }, []);

  const setLang = useCallback((newLang) => {
    const valid = newLang === "en" ? "en" : "id";
    setLangState(valid);
    try {
      localStorage.setItem("lang", valid);
      document.documentElement.lang = valid;
    } catch (e) {}
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "id" ? "en" : "id");
  }, [lang, setLang]);

  const t = useCallback(
    (path, fallback) => getTranslation(lang, path, fallback),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  return context || {
    lang: "id",
    setLang: () => {},
    toggleLang: () => {},
    t: (path, fallback) => getTranslation("id", path, fallback),
  };
}
