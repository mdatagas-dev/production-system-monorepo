"use client";
import { userDepartment } from "@/lib/userRoles.mjs";
import { useState } from "react";
import { LogIn } from "lucide-react";
import Toast from "@/components/alert/toast";
import Input from "@/components/common/Input";
import Button from "@/components/common/Button";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useLanguage } from "@/hooks/useLanguage";
import LanguageToggle from "@/components/common/LanguageToggle";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { lang, t } = useLanguage();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());

    try {
      const res = await fetch(`${apiBaseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(data),
      });

      const rawText = await res.text();
      let result;

      try {
        result = JSON.parse(rawText);
      } catch (parseErr) {
        console.error("Server mengirim respons non-JSON:", rawText);
        throw new Error(`Server Error (${res.status}): Cek konsol backend.`);
      }

      if (!res.ok) {
        setError(result.message || result.error || "Gagal Login");
        setTimeout(() => setError(""), 3000);
        setIsLoading(false);
        return;
      }

      if (result.user) {
        localStorage.setItem("user", JSON.stringify(result.user));
      }

      window.location.href = userDepartment(result.user).toLowerCase() === "qc"
        ? "/studio/manage/scannings?is_rework=true" : "/studio/dashboard";
    } catch (error) {
      console.error("Login catch error:", error);
      setError(error.message || "Internal Server Error");
      setTimeout(() => setError(""), 3000);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-surface flex flex-col justify-center items-center relative overflow-hidden p-5 sm:p-10"
         style={{ paddingTop: '40px', paddingBottom: '40px' }}>
      {/* sm breakpoint: padding-top and padding-bottom become 56px */}

      {/* Language Switcher in Corner */}
      <div className="absolute top-4 right-4 z-20">
        <LanguageToggle />
      </div>

      {/* Toast Notification */}
      {error && <Toast text={error} type="error" />}

      {/* Main Card Container */}
      <div className="relative z-10 w-full max-w-[420px]">

        {/* Login Card */}
        {/* MD3 card: surface-container-low, 28px radius, no border or shadow. */}
        <div className="bg-surface-container-low rounded-[28px] overflow-hidden" style={{ padding: '24px 24px' }}>
          <div className="sm:p-4"></div>

          <div className="text-center mb-6">
            {/* Title: MD3 Headline small */}
            <h1 className="text-[1.5rem] font-normal text-on-surface mb-2">{t("auth.welcomeBack", "Selamat datang kembali!")}</h1>
            <p className="text-[0.875rem] text-on-surface-variant">{t("auth.subtitle", "Masukkan kredensial Anda untuk mengakses aplikasi")}</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              id="username"
              name="username"
              label={t("auth.username", "Username")}
              placeholder={lang === "en" ? "Enter username" : "Masukkan username"}
              required
              autoComplete="username"
            />

            <Input
              id="password"
              name="password"
              type="password"
              label={lang === "en" ? "Password" : "Kata sandi"}
              placeholder={lang === "en" ? "Enter password" : "Masukkan kata sandi"}
              required
              autoComplete="current-password"
            />

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              fullWidth
              icon={LogIn}
              isLoading={isLoading}
              disabled={isLoading}
            >
              {isLoading ? t("auth.loggingIn", "Sedang masuk...") : t("auth.login", "Masuk")}
            </Button>
          </form>

        </div>

      </div>
    </div>
  );
}
