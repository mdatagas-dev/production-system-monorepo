"use client";
import { accountRole, userDepartment } from "@/lib/userRoles.mjs";
import { useState, useEffect } from "react";
import { Menu, X, Sun, Moon } from "lucide-react";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useLanguage } from "@/hooks/useLanguage";
import LanguageToggle from "@/components/common/LanguageToggle";

export function Header({ user, onMenuToggle, isMobileSidebarOpen }) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [theme, setTheme] = useState("light");
  const [isMounted, setIsMounted] = useState(false);
  const { t } = useLanguage();
  const roleLabel = accountRole(user) === "superuser" ? "Superuser" : accountRole(user) === "user" ? "User" : "";
  const userDetails = [roleLabel, userDepartment(user)].filter(Boolean).join(" · ");

  useEffect(() => {
    setIsMounted(true);
    const activeTheme =
      document.documentElement.getAttribute("data-theme") ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(activeTheme);
  }, []);

  const handleToggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    localStorage.setItem("theme", nextTheme);
  };

  const handleLogout = async () => {
    try {
      await fetch(`${apiBaseUrl}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error(error);
    } finally {
      localStorage.removeItem("user");
      window.location.href = "/auth/login";
    }
  };

  // MD3 top app bar: flat and tonal. Depth comes from the surface tone, not
  // from a border or shadow.
  return (
    <header className="bg-surface h-16 flex items-center px-6 justify-between">
      {/* Left Section: Empty for now */}
      <div />

      {/* Right Section: Language Toggle, Theme Toggle & User Info */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Language Switcher */}
        <LanguageToggle />

        {/* Theme Switcher */}
        <button
          onClick={handleToggleTheme}
          className="btn-touch-target flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label={theme === "dark" ? t("header.toLightMode", "Ubah ke mode terang") : t("header.toDarkMode", "Ubah ke mode gelap")}
          title={theme === "dark" ? t("header.lightMode", "Mode terang") : t("header.darkMode", "Mode gelap")}
        >
          {isMounted ? (
            theme === "dark" ? (
              <Sun className="w-5 h-5 flex-shrink-0" />
            ) : (
              <Moon className="w-5 h-5 flex-shrink-0" />
            )
          ) : (
            <span className="w-5 h-5 flex-shrink-0" />
          )}
        </button>

        {user && (
          <div className="flex items-center gap-4 ml-1">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-medium text-on-surface">{user.fullname || "Pengguna"}</span>
              <span className="text-xs text-on-surface-variant">{userDetails}</span>
            </div>
            <div className="relative">
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="btn-touch-target w-10 h-10 bg-primary-container text-on-primary-container rounded-full flex items-center justify-center font-medium transition-colors hover:bg-primary-container/80 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
                aria-label={t("header.userMenu", "User menu")}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
              >
                {(user.fullname || "Pengguna").charAt(0).toUpperCase()}
              </button>
              {isUserMenuOpen && (
                // MD3 menu: surface-container-high, 12px radius, elevation 3.
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-48 bg-surface-container-high rounded-[12px] shadow-md py-2 z-50"
                >
                  <div className="px-4 py-2">
                    <p className="text-sm font-medium text-on-surface">{user.fullname || "Pengguna"}</p>
                    <p className="text-xs text-on-surface-variant">{userDetails}</p>
                  </div>
                  <button
                    role="menuitem"
                    className="w-full text-left px-4 h-12 text-sm text-error hover:bg-on-surface/8 transition-colors"
                    onClick={handleLogout}
                  >
                    {t("common.logout", "Logout")}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
