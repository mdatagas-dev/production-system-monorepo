const express = require("express");
const router = express.Router();
const { CATEGORIES } = require("../../lib/input");

// GET /meta/categories — daftar kategori produk + unit_type yang sah per kategori.
//
// Satu-satunya sumber kebenaran daftar ini adalah CATEGORIES di lib/input.js.
// Frontend mengambil lewat endpoint ini supaya penambahan kategori baru tidak
// perlu mengubah kode frontend.
router.get("/categories", (req, res) => {
  res.status(200).json({ data: CATEGORIES });
});

module.exports = router;
