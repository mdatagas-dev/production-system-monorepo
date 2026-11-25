import { useEffect, useState } from "react";
import apiBaseUrl from "@/lib/urlEndPoint";
import fetchWithAuth from "@/lib/fetchWithAuth";

// Sumber kebenaran daftar kategori ada di backend (lib/input.js), dibuka lewat
// GET /meta/categories. Frontend tidak menyimpan daftarnya sendiri lagi, jadi
// menambah kategori baru cukup di backend.
//
// Fungsi yang tersisa di sini hanyalah utilitas tampilan (displayModel).

let cache = null;

export async function fetchCategories() {
  if (cache) return cache;
  const result = await fetchWithAuth(`${apiBaseUrl}/meta/categories`);
  if (result?.data && typeof result.data === "object") {
    cache = result.data;
    return cache;
  }
  throw new Error(result?.error || "Gagal mengambil daftar kategori");
}

// Ambil daftar kategori sekali dan simpan di memori selama sesi.
// categories === null berarti masih memuat.
export function useCategories() {
  const [categories, setCategories] = useState(cache);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (categories) return;
    let alive = true;
    fetchCategories()
      .then((data) => alive && setCategories(data))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [categories]);

  return { categories, error };
}

export const categoryNames = (categories) => Object.keys(categories ?? {});

export const unitTypesFor = (categories, product) =>
  categories?.[product] ?? [];

// Tampilan gabungan, mis. "AN05CDG (IDU)"; model tanpa unit_type tampil apa adanya
export const displayModel = (model, unitType) =>
  unitType ? `${model} (${unitType})` : model || "";

const BADGE_PALETTE = [
  "bg-primary-container text-on-primary-container",
  "bg-tertiary-container text-on-tertiary-container",
  "bg-emerald-100 text-emerald-900",
  "bg-amber-100 text-amber-900",
  "bg-sky-100 text-sky-900",
  "bg-purple-100 text-purple-900",
  "bg-rose-100 text-rose-900",
  "bg-secondary-container text-on-secondary-container",
];

const BADGE_MAP = {
  PRODUCTION: "bg-primary-container text-on-primary-container",
  REWORK: "bg-amber-100 text-amber-900",
  IDU: "bg-sky-100 text-sky-900",
  ODU: "bg-emerald-100 text-emerald-900",
  CASSETTE: "bg-purple-100 text-purple-900",
  PORTABLE: "bg-tertiary-container text-on-tertiary-container",
  AC: "bg-primary-container text-on-primary-container",
  "WASHING MACHINE": "bg-teal-100 text-teal-900",
  SUPERUSER: "bg-tertiary-container text-on-tertiary-container",
  ADMIN: "bg-primary-container text-on-primary-container",
  USER: "bg-secondary-container text-on-secondary-container",
};

export const badgeClass = (value) => {
  const key = String(value ?? "").trim().toUpperCase();
  const tone =
    BADGE_MAP[key] ??
    BADGE_PALETTE[
      [...key].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
        BADGE_PALETTE.length
    ];
  return `inline-flex items-center rounded-[8px] px-2.5 py-0.5 text-[0.75rem] font-medium ${tone}`;
};
