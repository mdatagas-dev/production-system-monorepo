"use client";

import { USER_ROLES, accountRole, userDepartment } from "@/lib/userRoles.mjs";
import { Check, X } from "lucide-react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { useLanguage } from "@/hooks/useLanguage";

const DEPARTMENTS = ["ENG", "IT", "ppc", "QC"];

const FormUser = ({ onSubmit, onCancel, initialData = {} }) => {
  const { lang, t } = useLanguage();
  const storedDepartment = userDepartment(initialData);
  const initialDepartment = DEPARTMENTS.find((department) => department.toLowerCase() === storedDepartment.toLowerCase()) ?? storedDepartment;
  const departmentOptions = initialDepartment && !DEPARTMENTS.includes(initialDepartment)
    ? [...DEPARTMENTS, initialDepartment]
    : DEPARTMENTS;
  const initialRole = USER_ROLES.find((role) => role === accountRole(initialData)) || "";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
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
            {role === "superuser" ? "Superuser" : "User"}
          </option>
        ))}
      </Select>
      <Select
        label={lang === "en" ? "Department" : "Departemen"}
        name="departement"
        placeholder={lang === "en" ? "Select department" : "Pilih departemen"}
        defaultValue={initialDepartment}
        required
        fieldClassName="w-full"
      >
        {departmentOptions.map((department) => (
          <option key={department} value={department}>{department}</option>
        ))}
      </Select>
      <Input
        type="text"
        label={lang === "en" ? "Section" : "Bagian"}
        name="section"
        placeholder={lang === "en" ? "Enter section" : "Masukkan bagian"}
        defaultValue={initialData.section ?? ""}
        maxLength={255}
        fieldClassName="w-full"
      />
      <Input
        type="text"
        label={lang === "en" ? "Full name" : "Nama lengkap"}
        name="fullname"
        placeholder={lang === "en" ? "Enter full name" : "Masukkan nama lengkap"}
        defaultValue={initialData.fullname || ""}
        required
        fieldClassName="w-full"
      />
      <Input
        type="password"
        label="Password"
        name="password"
        placeholder={lang === "en" ? "Enter password" : "Masukkan password"}
        defaultValue={initialData.password ?? ""}
        autoComplete="new-password"
        required={!initialData.id}
        hint={initialData.id ? (lang === "en" ? "Leave blank to keep the current password" : "Kosongkan jika tidak ingin mengubah password") : undefined}
        fieldClassName="w-full"
      />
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
