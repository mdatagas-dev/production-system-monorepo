"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MainLayout } from "@/components/layout";
import { usePathname } from "next/navigation";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { LanguageProvider } from "@/context/LanguageContext";
import { userDepartment, canAccessPage } from "@/lib/userRoles.mjs";

export default function ClientLayout({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const pathName = usePathname();

  const isLoginPage = pathName === "/auth/login";
  const isDisplayPage = pathName === "/display" || pathName.startsWith("/display/");
  const isRestrictedPage = !!user && !canAccessPage(user, pathName);

  useEffect(() => {
    if (isRestrictedPage) router.replace(userDepartment(user).toLowerCase() === "qc" ? "/manage/scannings?is_rework=true" : "/dashboard");
  }, [isRestrictedPage, router, user]);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      if (!isLoginPage && !isDisplayPage) {
        setIsLoading(true);
        window.location.replace("/auth/login");
      } else {
        setIsLoading(false);
      }
    };

    window.addEventListener("auth:expired", handleSessionExpired);
    return () => window.removeEventListener("auth:expired", handleSessionExpired);
  }, [router, isLoginPage, isDisplayPage]);

  useEffect(() => {
    let cancelled = false;
    const storedUser =
      typeof window !== "undefined" ? localStorage.getItem("user") : null;

    if (!storedUser) {
      if (!isLoginPage && !isDisplayPage) {
        window.location.replace("/auth/login");
      }
    } else {
      if (isLoginPage) {
        try {
          const destination = userDepartment(JSON.parse(storedUser)).toLowerCase() === "qc"
            ? "/manage/scannings?is_rework=true" : "/dashboard";
          router.replace(destination);
        } catch {
          localStorage.removeItem("user");
        }
      } else {
        try {
          const parsedUser = JSON.parse(storedUser);
          if (!parsedUser || typeof parsedUser !== "object") {
            throw new Error("Invalid stored user");
          }
          setUser(parsedUser);
          if (parsedUser.id && !isDisplayPage && userDepartment(parsedUser).toLowerCase() !== "qc") {
            fetchWithAuth(`${apiBaseUrl}/users?keyword=${encodeURIComponent(parsedUser.id)}`)
              .then((result) => {
                const profile = result?.data?.find((item) => item.id === parsedUser.id);
                const current = localStorage.getItem("user");
                if (cancelled || !profile || !current) return;
                const cached = JSON.parse(current);
                if (cached.id !== profile.id) return;
                const refreshed = { ...cached, fullname: profile.fullname };
                localStorage.setItem("user", JSON.stringify(refreshed));
                setUser(refreshed);
              })
              .catch(() => { /* Keep the cached identity when profile refresh is unavailable. */ });
          }
        } catch {
          localStorage.removeItem("user");
          setUser(null);
          if (!isDisplayPage) window.location.replace("/auth/login");
        }
      }
    }
    setIsLoading(false);
    return () => { cancelled = true; };
  }, [pathName, router, isLoginPage, isDisplayPage]);

  if (isLoading || isRestrictedPage) {
    return null;
  }

  return (
    <LanguageProvider>
      {/* Halaman login: tanpa sidebar dan header */}
      {isLoginPage && <div className="w-screen h-screen">{children}</div>}

      {/* Halaman display: full width tanpa layout */}
      {isDisplayPage && <div className="w-screen h-screen">{children}</div>}

      {/* Halaman utama: dengan header dan sidebar */}
      {!isLoginPage && !isDisplayPage && (
        <MainLayout user={user}>{children}</MainLayout>
      )}
    </LanguageProvider>
  );
}
