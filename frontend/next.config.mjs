import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from "next/constants.js";

// NEXT_PUBLIC_* ditanam ke bundel saat build, jadi nilai kosong tidak bisa

const REQUIRED_VAR = {
  [PHASE_PRODUCTION_BUILD]: "NEXT_PUBLIC_API_BASE_URL_PRODUCTION",
  [PHASE_DEVELOPMENT_SERVER]: "NEXT_PUBLIC_API_BASE_URL_DEV",
};

/** @type {(phase: string) => import("next").NextConfig} */
export default (phase) => {
  const requiredVar = REQUIRED_VAR[phase];
  if (requiredVar && !process.env[requiredVar]) {
    throw new Error(
      `${requiredVar} belum diisi. Salin .env.example menjadi .env lalu isi nilainya, kemudian ulangi perintahnya.`,
    );
  }

  return {
    output: "standalone",
    basePath: "/studio",
    // Teruskan /api/* ke backend tanpa membuat browser lintas-origin.
    async rewrites() {
      if (phase !== PHASE_PRODUCTION_BUILD && !process.env.NEXT_PUBLIC_API_BASE_URL_PRODUCTION) {
        return [];
      }

      return [
        {
          source: "/api/:path*",
          destination: `${process.env.NEXT_PUBLIC_API_BASE_URL_PRODUCTION}/:path*`,
        },
      ];
    },
    // Redirect di level server, bukan lewat redirect() di page: halaman "/"
    async redirects() {
      return [
        {
          source: "/manage/datascans",
          destination: "/manage/scannings",
          permanent: true,
        },
        {
          source: "/manage/scannings/history/:registId/:historyId",
          destination: "/manage/scannings/history/:registId",
          permanent: false,
        },
        {
          source: "/",
          destination: "/dashboard",
          permanent: false,
        },
        {
          source: "/",
          basePath: false,
          destination: "/studio/dashboard",
          permanent: false,
        },
        // Route lama sebelum modul Scanning berganti nama (2026-11-19).
        {
          source: "/manage/registscans",
          destination: "/manage/scannings",
          permanent: true,
        },
        {
          source: "/manage/registscans/:path*",
          destination: "/manage/scannings/:path*",
          permanent: true,
        },
        // Konsol scan & riwayat pindah ke tangga Scanning (2026-11-19).
        // URL lama tidak pernah membawa id registrasi, jadi tujuan akhirnya
        // tetap daftar Scanning.
        // Urutan penting: spesifik dulu sebelum tangkap umum.
        {
          source: "/manage/scanprods/history",
          destination: "/manage/scannings",
          permanent: true,
        },
        {
          source: "/manage/scanprods/history/:path*",
          destination: "/manage/scannings",
          permanent: true,
        },
        {
          source: "/manage/scanprods",
          destination: "/manage/scannings",
          permanent: true,
        },
        {
          source: "/manage/scanprods/:path*",
          destination: "/manage/scannings",
          permanent: true,
        },
        // Scan & riwayat kini wajib bawa id registrasi
        // (/scannings/scan/{id}, /scannings/history/{id}). Tanpa redirect ini,
        // /scannings/scan jatuh ke rute dinamis /scannings/[id] (halaman
        // detail) dengan id="scan" yang tidak valid.
        {
          source: "/manage/scannings/scan",
          destination: "/manage/scannings",
          permanent: true,
        },
        {
          source: "/manage/scannings/history",
          destination: "/manage/scannings",
          permanent: true,
        },
      ];
    },
  };
};
