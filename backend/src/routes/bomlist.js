const express = require("express");
const router = express.Router();
const prisma = require("../../lib/prisma");
const { trimmed } = require("../../lib/input");

router.get("/", async (req, res) => {
  const { page = 1, limit = 10, keyword = "" } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const isUUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      keyword,
    );

  const where = {
    deleted_at: null,
    ...(keyword
      ? {
          OR: [
            isUUID ? { id: { equals: keyword } } : undefined,
            { sn_carton: { contains: keyword, mode: "insensitive" } },
            { model: { contains: keyword, mode: "insensitive" } },
            { pcb_idu: { contains: keyword, mode: "insensitive" } },
            { pcb_odu: { contains: keyword, mode: "insensitive" } },
            { pcb_wm: { contains: keyword, mode: "insensitive" } },
            { frame_pcb: { contains: keyword, mode: "insensitive" } },
            { sn_motor: { contains: keyword, mode: "insensitive" } },
            { sn_accessories: { contains: keyword, mode: "insensitive" } },
            { order_number: { contains: keyword, mode: "insensitive" } },
            { po_number: { contains: keyword, mode: "insensitive" } },
            { sn: { contains: keyword, mode: "insensitive" } },
          ].filter(Boolean),
        }
      : {}),
  };
  try {
    const total = await prisma.bomlist.count({ where });
    const result = await prisma.bomlist.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: {
        timestamps: "desc",
      },
    });

    res.status(200).json({
      data: result,
      total,
      currentPages: Number(page),
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    // console.log("Error In Read Bomlist", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/post", async (req, res) => {
  const handleData = req.body || {};
  const model = trimmed(handleData.model);
  const poNumber = trimmed(handleData.po_number);

  if (!model) {
    return res.status(400).json({ error: "model wajib diisi" });
  }

  if (!poNumber) {
    return res.status(400).json({ error: "po_number wajib diisi" });
  }

  try {
    const modelExists = await prisma.model.findFirst({
      where: { model, deleted_at: null },
    });

    if (!modelExists) {
      return res.status(400).json({
        error: `Model ${model} tidak terdaftar di master model`,
      });
    }

    const result = await prisma.bomlist.create({
      data: {
        sn_carton: handleData.sn_carton,
        // model & order_number adalah kunci pencocokan BOM, jadi di-trim dulu
        // supaya sama persis dengan nilai yang dipakai saat query
        model,
        pcb_idu: handleData.pcb_idu,
        pcb_odu: handleData.pcb_odu,
        pcb_wm: handleData.pcb_wm,
        frame_pcb: handleData.frame_pcb,
        sn_motor: handleData.sn_motor,
        sn_accessories: handleData.sn_accessories,
        order_number: trimmed(handleData.order_number),
        po_number: poNumber,
        sn: handleData.sn,
      },
    });
    res.status(200).json({ message: "success", data: result });
  } catch (error) {
    // console.log("Error In Create Bomlist: ", error);
    res.status(200).json({ error: "Internal Server Error" });
  }
});

router.put("/edit/:id", async (req, res) => {
  const { id } = req.params;
  const handleData = req.body || {};
  const model = trimmed(handleData.model);
  const poNumber = trimmed(handleData.po_number);

  if (!model) {
    return res.status(400).json({ error: "model wajib diisi" });
  }

  if (!poNumber) {
    return res.status(400).json({ error: "po_number wajib diisi" });
  }

  try {
    const modelExists = await prisma.model.findFirst({
      where: { model, deleted_at: null },
    });

    if (!modelExists) {
      return res.status(400).json({
        error: `Model ${model} tidak terdaftar di master model`,
      });
    }

    const result = await prisma.bomlist.update({
      where: {
        id: id,
        deleted_at: null,
      },
      data: {
        sn_carton: handleData.sn_carton,
        model,
        pcb_idu: handleData.pcb_idu,
        pcb_odu: handleData.pcb_odu,
        pcb_wm: handleData.pcb_wm,
        frame_pcb: handleData.frame_pcb,
        sn_motor: handleData.sn_motor,
        sn_accessories: handleData.sn_accessories,
        order_number: trimmed(handleData.order_number),
        po_number: poNumber,
        sn: handleData.sn,
      },
    });
    res.status(200).json({ message: "success", data: result });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Data tidak ditemukan" });
    // console.log("Error In Update Bomlist", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.delete("/delete/:id", async (req, res) => {
  const { id } = req.params;

  try {
    await prisma.bomlist.update({
      where: { id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    res.status(200).json({ message: "success" });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Data tidak ditemukan" });
    // console.log("Error In Delete Bomlist", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

module.exports = router;
