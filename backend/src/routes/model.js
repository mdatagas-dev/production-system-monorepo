const express = require("express");
const router = express.Router();
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const prisma = require("../../lib/prisma");
const { modelWeightSettings } = require("../../lib/weight-check");
const {
  normalizeCategory,
  resolveUnitType,
  trimmed,
} = require("../../lib/input");

// "" / null -> null (dikosongkan), undefined -> jangan diubah, selain itu angka
const parsePk = (pk) => {
  if (pk === undefined) return { value: undefined };
  if (pk === null || String(pk).trim() === "") return { value: null };
  const value = Number(pk);
  return Number.isFinite(value)
    ? { value }
    : { error: "pk harus berupa angka" };
};

router.get("/", async (req, res) => {
  const { page = 1, limit = 10, keyword = "", product = "" } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const search = trimmed(keyword);
  // Halaman detail/edit mengambil satu baris lewat /model?keyword=<uuid>,
  // jadi keyword yang berbentuk UUID juga dicocokkan ke kolom id.
  const isUUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      search,
    );

  const filters = [];
  // filter kategori, mis. /model?product=WASHING MACHINE
  if (trimmed(product)) {
    filters.push({ product: { equals: normalizeCategory(product) } });
  }
  if (search) {
    filters.push({
      OR: [
        isUUID ? { id: { equals: search } } : undefined,
        { brand: { contains: search, mode: "insensitive" } },
        { model: { contains: search, mode: "insensitive" } },
        { product: { contains: search, mode: "insensitive" } },
      ].filter(Boolean),
    });
  }

  const where = {
    deleted_at: null,
    ...(filters.length > 0 ? { AND: filters } : {}),
  };

  try {
    const total = await prisma.model.count({ where });
    const result = await prisma.model.findMany({
      where,
      skip: Number.isNaN(skip) ? 0 : skip,
      take: Number(limit),
      orderBy: { created_at: "desc" },
    });

    const resultIndex = result.map((item, index) => ({
      ...item,
      index: skip + index + 1,
    }));
    res.status(200).json({
      data: resultIndex,
      total,
      currentPages: Number(page),
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    // console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/post", async (req, res) => {
  const { brand, model, unit_type, pk, linkimage, product } = req.body || {};

  const category = normalizeCategory(product);
  const baseModel = trimmed(model);

  if (baseModel === "") {
    return res.status(400).json({ error: "model wajib diisi" });
  }

  // unit_type ditentukan kategori: AC -> IDU/ODU/CASSETTE/PORTABLE, Washing Machine -> kosong
  const { unitType, error: unitTypeError } = resolveUnitType(
    category,
    unit_type,
  );
  if (unitTypeError) {
    return res.status(400).json({ error: unitTypeError });
  }

  const parsedPk = parsePk(pk);
  if (parsedPk.error) {
    return res.status(400).json({ error: parsedPk.error });
  }

  try {
    // Model dasar yang sama boleh punya baris IDU / ODU / CASSETTE / PORTABLE terpisah
    const weightSettings = modelWeightSettings(req.body || {});
    const checkModel = await prisma.model.findFirst({
      where: {
        model: baseModel,
        unit_type: unitType,
        product: category,
        deleted_at: null,
      },
    });

    if (checkModel !== null) {
      // duplikat = kesalahan input, bukan kegagalan server
      res.status(400).json({ error: "Double Model" });
      return;
    }

    const result = await prisma.model.create({
      data: {
        brand,
        model: baseModel,
        unit_type: unitType,
        pk: parsedPk.value,
        linkimage,
        product: category,
        ...weightSettings,
      },
    });
    res.status(200).json({ message: "Data berhasil ditambah", data: result });
  } catch (error) {
    // console.error(error.message);
    res
      .status(error.status || 500)
      .json({ error: error.status ? error.message : "Gagal menambahkan data" });
  }
});

router.put("/edit/:id", async (req, res) => {
  const { id } = req.params;
  const { brand, model, unit_type, pk, linkimage, product } = req.body || {};

  const category = normalizeCategory(product);
  const { unitType, error: unitTypeError } = resolveUnitType(
    category,
    unit_type,
  );
  if (unitTypeError) {
    return res.status(400).json({ error: unitTypeError });
  }

  const parsedPk = parsePk(pk);
  if (parsedPk.error) {
    return res.status(400).json({ error: parsedPk.error });
  }

  try {
    const saved = await prisma.model.findUnique({ where: { id } });
    if (!saved || saved.deleted_at) return res.status(404).json({ error: "Model tidak ditemukan" });
    const weightSettings = modelWeightSettings(req.body || {}, saved);
    const result = await prisma.model.update({
      where: {
        id: id,
      },
      data: {
        brand,
        model: trimmed(model) || undefined,
        unit_type: unitType,
        product: category,
        pk: parsedPk.value,
        linkimage,
        ...weightSettings,
      },
    });
    res.status(201).json(result);
  } catch (error) {
    // console.error(error);
    // pesan berupa string supaya frontend tidak menampilkan "[object Object]"
    res
      .status(error.status || 500)
      .json({ error: error.status ? error.message : "Gagal mengubah data" });
  }
});

router.delete("/delete/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await prisma.model.update({
      where: { id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    res.status(200).json({ result: result, message: "Deleted Succesfully" });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Model tidak ditemukan" });
    // console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Foto model: byte file mentah (bukan multipart) -> path relatif
// /uploads/models/... yang disimpan ke kolom linkimage; file-nya disajikan
// statis oleh index.js lewat GET /uploads/*.
const UPLOAD_DIR = path.join(__dirname, "../../uploads/models");
const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};

// Cocokkan tanda tangan byte pertama supaya isi file benar-benar gambar,
// bukan sekadar header Content-Type yang disesuaikan.
const isRealImage = (type, file) => {
  if (type === "image/jpeg") {
    return file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff;
  }
  if (type === "image/png") {
    return (
      file[0] === 0x89 && file[1] === 0x50 && file[2] === 0x4e && file[3] === 0x47
    );
  }
  if (type === "image/gif") {
    return file.slice(0, 4).toString("ascii") === "GIF8";
  }
  if (type === "image/webp") {
    return (
      file.slice(0, 4).toString("ascii") === "RIFF" &&
      file.slice(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
};

router.post(
  "/upload",
  express.raw({
    type: (req) =>
      String(req.headers["content-type"] || "").startsWith("image/"),
    limit: "5mb",
  }),
  async (req, res) => {
    const type = String(req.headers["content-type"] || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const extension = IMAGE_TYPES[type];

    if (!extension) {
      return res
        .status(400)
        .json({ error: "Foto harus berupa jpg, png, gif, atau webp" });
    }

    const file = req.body;
    if (!Buffer.isBuffer(file) || file.length === 0) {
      return res.status(400).json({ error: "File kosong" });
    }
    if (!isRealImage(type, file)) {
      return res.status(400).json({ error: "Isi file bukan gambar yang valid" });
    }

    try {
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      const filename = `${crypto.randomUUID()}.${extension}`;
      await fs.writeFile(path.join(UPLOAD_DIR, filename), file);
      return res.status(200).json({ url: `/uploads/models/${filename}` });
    } catch (error) {
      return res.status(500).json({ error: "Gagal menyimpan foto" });
    }
  },
);

module.exports = router;
