const express = require("express");
const router = express.Router();
const prisma = require("../../lib/prisma");
const { trimmed } = require("../../lib/input");

router.get("/", async (req, res) => {
  try {
    const lines = await prisma.line.findMany({
      where: { deleted_at: null },
      orderBy: { created_at: "desc" },
    });
    res.status(200).json({ message: "success", data: lines });
  } catch (error) {
    // console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/post", async (req, res) => {
  const raw = req.body?.line;

  // Validasi bentuk dulu, sebelum .toUpperCase(): nilai non-string (angka,
  // objek, null) dulu melempar TypeError di luar try, jadi request dijawab 500
  // alih-alih 400.
  if (typeof raw !== "string") {
    return res.status(400).json({ error: "line wajib diisi" });
  }

  // Nama line dipakai sebagai kunci pencocokan dashboard (aln.line ILIKE
  // rgs.subline), jadi spasi di ujung harus dibuang sebelum disimpan.
  const upCaseLine = trimmed(raw).toUpperCase();

  if (upCaseLine === "") {
    return res.status(400).json({ error: "line wajib diisi" });
  }

  if (upCaseLine.length > 255) {
    return res.status(400).json({ error: "line maksimal 255 karakter" });
  }

  try {
    //   validation
    const existingLine = await prisma.line.findFirst({
      where: { line: upCaseLine, deleted_at: null },
    });

    if (existingLine) {
      return res.status(400).json({ error: "Line already exists" });
    }

    const newLine = await prisma.line.create({
      data: {
        line: upCaseLine,
      },
    });
    res
      .status(201)
      .json({ message: "Line created successfully", data: newLine });
  } catch (error) {
    res.status(500).json({ error: "Internal Server Error" });
    // console.error(error);
  }
});

router.patch("/:id/display", async (req, res) => {
  if (typeof req.body?.display !== "boolean") {
    return res.status(400).json({ error: "display harus boolean" });
  }

  try {
    const line = await prisma.line.update({
      where: { id: req.params.id, deleted_at: null },
      data: { display: req.body.display },
    });
    res.status(200).json({ message: "Display line diperbarui", data: line });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Line tidak ditemukan" });
    res.status(500).json({ error: "Gagal memperbarui display line" });
  }
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const deletedLine = await prisma.line.update({
      where: { id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    res
      .status(200)
      .json({ message: "Line deleted successfully", data: deletedLine });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Line tidak ditemukan" });
    // console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
