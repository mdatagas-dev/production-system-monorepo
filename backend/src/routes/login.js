const { accountRole, userDepartment } = require("../../lib/user-role");
const express = require("express");
const router = express.Router();
const prisma = require("../../lib/prisma");
const redis = require("../config/redis");
const bcrypt = require("bcrypt");
const crypto = require("crypto");

// Durasi session dalam detik (default 8 jam), bisa di-override lewat env SESSION_TTL
const SESSION_TTL = Number(process.env.SESSION_TTL) || 8 * 60 * 60;
// Batas percobaan login gagal sebelum lockout
const MAX_ATTEMPTS = 5;
// Durasi lockout setelah gagal login (10 menit)
const LOCKOUT_TTL = 10 * 60;

// Baca satu cookie dari header "Cookie" (tanpa dependensi eksternal)
const parseCookie = (header, name) => {
  if (!header) return null;
  const match = header
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

// POST /auth/login — alur:
// 1. validasi body (username + password wajib)
// 2. cek rate limit per IP di Redis (5x gagal -> lockout 10 menit)
// 3. cari user di PostgreSQL + bcrypt.compare
// 4. sukses: buat session_id random -> simpan user payload di Redis session:<id>
// 5. Set-Cookie session_id (HttpOnly, SameSite=Lax, Secure di production)
router.post("/login", async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: "Username dan password wajib diisi" });
  }

  // Key Redis untuk menghitung percobaan gagal per IP
  const failKey = `login_fail:${req.ip}`;

  try {
    // Rate limit: kalau sudah >= 5x gagal, tolak dulu
    const fails = Number(await redis.get(failKey)) || 0;
    if (fails >= MAX_ATTEMPTS) {
      return res
        .status(429)
        .json({ error: "Terlalu banyak percobaan, coba lagi nanti" });
    }

    // Cari user berdasarkan username di tabel users
    const findUser = await prisma.users.findFirst({
      where: { username: username.trim(), deleted_at: null },
    });

    // User tidak ada / hash kosong -> anggap gagal, naikkan counter, 401
    // (pesan sama untuk user-tidak-ada dan password-salah, biar tak bocorkan info)
    if (!findUser || !findUser.hash) {
      await redis.incr(failKey);
      await redis.expire(failKey, LOCKOUT_TTL);
      return res.status(401).json({ error: "Username atau password salah" });
    }

    // Bandingkan password input dengan hash bcrypt di DB
    const passwordMatch = await bcrypt.compare(password, findUser.hash);
    if (!passwordMatch) {
      await redis.incr(failKey);
      await redis.expire(failKey, LOCKOUT_TTL);
      return res.status(401).json({ error: "Username atau password salah" });
    }

    // Login berhasil -> reset counter gagal
    await redis.del(failKey);

    // Buat session id acak (32 byte hex) sebagai identitas session
    const sessionId = crypto.randomBytes(32).toString("hex");
    // Payload user yang disimpan di session (dipakai middleware auth sebagai req.user)
    const user = {
      id: findUser.id,
      username: findUser.username,
      fullname: findUser.fullname,
      roleuser: accountRole(findUser),
      depart: userDepartment(findUser),
      section: findUser.section,
    };

    // Simpan session di Redis dengan TTL (SESSION_TTL detik)
    await redis.set(`session:${sessionId}`, JSON.stringify(user), {
      EX: SESSION_TTL,
    });

    // Kirim session id via cookie HttpOnly -> JS browser tidak bisa baca.
    // LAN berbasis HTTP perlu COOKIE_SECURE=false agar browser menyimpan cookie.
    // Default production tetap Secure untuk deployment yang memakai HTTPS.
    const cookieSecure =
      process.env.COOKIE_SECURE === undefined
        ? process.env.NODE_ENV === "production"
        : process.env.COOKIE_SECURE.toLowerCase() === "true";
    const secure = cookieSecure ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `session_id=${sessionId}; HttpOnly; Path=/; Max-Age=${SESSION_TTL}; SameSite=Lax${secure}`,
    );

    res.status(200).json({ message: "login successful", user });
  } catch (error) {
    // Log internal saja, jangan bocorkan detail error ke client
    console.error("Login error:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /auth/logout — hapus session dari Redis + bersihkan cookie di browser
router.post("/logout", async (req, res) => {
  // Ambil session id dari cookie yang dikirim client
  const sessionId = parseCookie(req.headers.cookie || "", "session_id");

  try {
    // Hapus key session di Redis -> session langsung tidak valid
    if (sessionId) {
      await redis.del(`session:${sessionId}`);
    }
    // Set cookie kadaluarsa (Max-Age=0) di sisi browser
    res.setHeader(
      "Set-Cookie",
      "session_id=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax",
    );
    res.status(200).json({ message: "logout successful" });
  } catch (error) {
    console.error("Logout error:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

module.exports = router;
