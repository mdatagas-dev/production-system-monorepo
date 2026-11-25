"use client";

import { USER_ROLES, userRole } from "@/lib/userRoles.mjs";
import { Check, Info, X } from "lucide-react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { useLanguage } from "@/hooks/useLanguage";

const FormUser = ({ onSubmit, onCancel, initialData = {} }) => {
  const { lang, t } = useLanguage();
  const initialRole = USER_ROLES.find((role) => role.toLowerCase() === userRole(initialData)) || "";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {!initialData.id && (
        <div role="status" className="flex items-start gap-3 rounded-[6px] border border-outline-variant border-l-4 border-l-primary bg-surface px-4 py-3 text-on-surface shadow-sm">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary-ink" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-on-surface-variant">
              {lang === "en" ? "Information" : "Informasi"}
            </p>
            <p className="text-sm">
              {lang === "en" ? "Default password for new accounts: " : "Password default akun baru: "}
              <strong>Minimal8@</strong>
            </p>
          </div>
        </div>
      )}
      <Input
        type="text"
        label="Username"
        name="username"
        placeholder={lang === "en" ? "Enter username" : "Masukkan username"}
        defaultValue={initialData.username || ""}
        required
        fieldClassName="w-full"
      />
      <Select
        label={t("common.roleUser", "Peran Pengguna")}
        name="roleuser"
        placeholder={lang === "en" ? "Select user role" : "Pilih peran pengguna"}
        defaultValue={initialRole}
        required
        fieldClassName="w-full"
      >
        {USER_ROLES.map((role) => (
          <option key={role} value={role}>
            {role === "admin" ? "Admin" : role}
          </option>
        ))}
      </Select>
      <Input
        type="text"
        label={lang === "en" ? "Full name" : "Nama lengkap"}
        name="fullname"
        placeholder={lang === "en" ? "Enter full name" : "Masukkan nama lengkap"}
        defaultValue={initialData.fullname || ""}
        required
        fieldClassName="w-full"
      />
      {!initialData.id && <input type="hidden" name="password" value="Minimal8@" />}
      <div className="modal-action mt-2 flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" icon={X} onClick={onCancel}>
            {t("common.cancel", "Batal")}
          </Button>
        )}
        <Button type="submit" variant="primary" icon={Check}>
          {t("common.save", "Simpan")}
        </Button>
      </div>
    </form>
  );
};

export default FormUser;
