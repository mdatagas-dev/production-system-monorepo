const { userRole, userDepartment } = require("../../lib/user-role");
const { getWeightSpec } = require("../../lib/weight-check");
const express = require("express");
const router = express.Router();
const prisma = require("../../lib/prisma");
const { normalizeUnitType, trimmed } = require("../../lib/input");

router.use((req, res, next) => {
  if (userDepartment(req.user).toLowerCase() === "qc" && (!["GET", "HEAD"].includes(req.method) || req.path !== "/")) {
    return res.status(403).json({ error: "QC hanya dapat mengakses data rework" });
  }
  next();
});

router.get("/", async (req, res) => {
  const {
    page = 1,
    limit = 10,
    keyword = "",
    is_rework = "",
    model = "",
    unit_type = "",
    subline = "",
  } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const isUUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      keyword,
    );

  let optionQuery = userDepartment(req.user).toLowerCase() === "qc" ? " AND rgs.is_rework = TRUE" : "";
  let params = [];
  let sql = "";
  let sqlcount = "";

  if (keyword) {
    params.push(
      `%${keyword}%`,
      `%${keyword}%`,
      `%${keyword}%`,
      `%${keyword}%`,
      `%${keyword}%`,
      `%${keyword}%`,
    );
    optionQuery += ` AND (
    rgs.model ILIKE $${params.length - 5}
    OR rgs.unit_type ILIKE $${params.length - 4}
    OR rgs.id::text ILIKE $${params.length - 3}
    OR rgs.order_number ILIKE $${params.length - 2}
    OR rgs.po_number ILIKE $${params.length - 1}
    OR rgs.subline ILIKE $${params.length}
  )`;
  }
  if (is_rework === "true" || is_rework === "false") {
    params.push(is_rework === "true");
    optionQuery += ` AND rgs.is_rework = $${params.length}`;
  }
  if (trimmed(model)) {
    params.push(trimmed(model));
    optionQuery += ` AND rgs.model ILIKE $${params.length}`;
  }
  if (trimmed(unit_type)) {
    params.push(normalizeUnitType(unit_type));
    optionQuery += ` AND rgs.unit_type = $${params.length}`;
  }
  if (trimmed(subline)) {
    params.push(trimmed(subline));
    optionQuery += ` AND rgs.subline ILIKE $${params.length}`;
  }
  if (["admin", "qc"].includes(userRole(req.user))) {
    params.push(Number(limit), Number(skip));
    sqlcount = `
    SELECT COUNT(id)::INTEGER FROM registscan AS rgs WHERE rgs.deleted_at IS NULL ${optionQuery}
    `;
    sql = `
      SELECT
      rgs.*,
      TO_CHAR(rgs.timestamps, 'YYYY-MM-DD HH24:MI:SS') AS timestamp_wib,
      (COUNT(rcd.id_regist) + COUNT(rwk.id_regist))::INTEGER AS total
    FROM registscan AS rgs
    LEFT JOIN recordscan AS rcd
      ON rgs.id = rcd.id_regist::uuid AND NOT rgs.is_rework
    LEFT JOIN rework_data AS rwk
      ON rgs.id = rwk.id_regist::uuid AND rgs.is_rework
    WHERE rgs.deleted_at IS NULL
      ${optionQuery}
    GROUP BY rgs.id
    ORDER BY rgs.timestamps DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `;
  } else {
    // userid ditaruh di akhir supaya placeholder keyword ($1..$5) tidak
    // bergeser -- unshift sebelumnya membuat semua kondisi keyword membandingkan
    // kolom yang salah (hasil search kosong tanpa error).
    params.push(req.user.id);
    params.push(Number(limit), Number(skip));

    sql = `
    SELECT
      rgs.*,
      TO_CHAR(rgs.timestamps, 'YYYY-MM-DD HH24:MI:SS') AS timestamp_wib,
      (COUNT(rcd.id_regist) + COUNT(rwk.id_regist))::INTEGER AS total
    FROM registscan AS rgs
    LEFT JOIN recordscan AS rcd
      ON rgs.id = rcd.id_regist::uuid AND NOT rgs.is_rework
    LEFT JOIN rework_data AS rwk
      ON rgs.id = rwk.id_regist::uuid AND rgs.is_rework
    WHERE rgs.userid = $${params.length - 2}
      AND rgs.deleted_at IS NULL
      ${optionQuery}
    GROUP BY rgs.id, rgs.model, rgs.order_number, rgs.subline,rgs.plan, rgs.po_number
    ORDER BY rgs.timestamps DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `;

    sqlcount = `
    SELECT COUNT(id)::INTEGER FROM registscan AS rgs WHERE userid = $${params.length - 2} AND rgs.deleted_at IS NULL ${optionQuery}
    `;
  }

  try {
    const result = await prisma.$queryRawUnsafe(sql, ...params);

    // Query COUNT tidak merujuk limit/offset, jadi keduanya harus dibuang dulu.
    // Sebelumnya diteruskan semua, sehingga Postgres menolak
    // ("bind message supplies 2 parameters, but prepared statement requires 0")
    // dan seluruh endpoint GET /registscan balas 500.
    const filterParams = params.slice(0, params.length - 2);
    const total = await prisma.$queryRawUnsafe(sqlcount, ...filterParams);

    // Kirim wall-clock WIB langsung dari PostgreSQL. Ini mencegah parser
    // Date Node/Timezone PM2 menggeser waktu saat response dikirim.
    const resultIndex = result.map(({ timestamp_wib, ...item }, index) => ({
      ...item,
      timestamps: timestamp_wib ?? item.timestamps,
      index: skip + index + 1,
    }));

    res.status(200).json({
      data: resultIndex,
      total: total[0].count,
      currentPage: Number(page),
      totalPages: Math.ceil(total[0].count / limit),
    });
  } catch (error) {
    // console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/checkregist", async (req, res) => {
  const iduser = req.headers["iduser"];
  try {
    const result = await prisma.$queryRaw`
      SELECT
      rgs.id AS id,
      rgs.model AS model,
      rgs.unit_type AS unit_type,
      rgs.plan AS plan,
      rgs.is_rework,
      (COUNT(rcd.id_regist) + COUNT(rwk.id_regist))::INT AS total
      FROM registscan AS rgs
        LEFT JOIN recordscan AS rcd
        ON rgs.id = rcd.id_regist::uuid AND NOT rgs.is_rework
    LEFT JOIN rework_data AS rwk
      ON rgs.id = rwk.id_regist::uuid AND rgs.is_rework
    WHERE rgs.userid = ${iduser} AND rgs.deleted_at IS NULL
    GROUP BY rgs.id, rgs.model, rgs.unit_type, rgs.plan
    HAVING rgs.plan > (COUNT(rcd.id_regist) + COUNT(rwk.id_regist));
    `;

    res.status(200).json({ data: result });
  } catch (error) {
    // console.log("Handle error checkregist", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/post", async (req, res) => {
  const { use_scale = false } = req.body || {};
  const isRework = req.body?.is_rework ?? false;
  if (typeof isRework !== "boolean" || req.body?.is_rework === null) {
    return res.status(400).json({ error: "is_rework harus boolean" });
  }
  const {
    model,
    unit_type,
    order_number,
    po_number,
    subline,
    userid,
    shift,
    plan,
    sn,
    sn_motor,
    pcb_odu,
    pcb_idu,
    pcb_wm,
    frame_pcb,
    sn_carton,
    sn_accessories,
  } = req.body || {};

  const unitType = normalizeUnitType(unit_type);
  const baseModel = trimmed(model);
  const orderNumber = trimmed(order_number);
  const poNumber = trimmed(po_number);

  // Validasi dulu, sebelum trim/query DB: field kosong harus jadi 400,
  // bukan 500 dari .trim() pada undefined atau 404 yang menyesatkan.
  // unit_type tidak wajib di sini: kategori Washing Machine memang tanpa
  // pembagian unit, dan kecocokannya divalidasi lewat master model di bawah.
  const missing = Object.entries({
    model: baseModel,
    order_number: orderNumber,
    po_number: poNumber,
    subline: trimmed(subline),
    userid: trimmed(userid),
  })
    .filter(([, value]) => value === "")
    .map(([name]) => name);

  if (missing.length > 0) {
    return res.status(400).json({ error: `Harap isi field: ${missing.join(", ")}` });
  }

  let planning = null;
  if (plan !== undefined && plan !== null && String(plan).trim() !== "") {
    planning = Number(plan);
    if (!Number.isInteger(planning) || planning < 0) {
      return res
        .status(400)
        .json({ error: "plan harus berupa angka bulat >= 0" });
    }
  }

  try {
    // Model + unit_type harus terdaftar di master model. Ini sekaligus
    // memastikan unit_type sesuai kategori (AC: IDU/ODU/CASSETTE/PORTABLE, Washing
    // Machine: kosong), jadi aturannya cukup ada di satu tempat.
    const masterModel = await prisma.model.findFirst({
      where: {
        model: baseModel,
        unit_type: unitType || null,
        deleted_at: null,
      },
    });

    if (!masterModel) {
      return res.status(400).json({
        error: `Model ${baseModel}${unitType ? ` (${unitType})` : ""} tidak terdaftar di master model`,
      });
    }

    await getWeightSpec(prisma, { ...masterModel, use_scale });

    // BOM dikunci oleh model dasar + order number + PO, dipakai bersama IDU & ODU
    const odEng = await prisma.bomlist.findMany({
      where: {
        model: baseModel,
        order_number: orderNumber,
        po_number: poNumber,
        deleted_at: null,
      },
    });

    if (odEng.length === 0) {
      return res.status(404).json({ error: "Batch tidak ada di bomlist" });
    }

    const result = await prisma.registscan.create({
      data: {
        // Default database menyimpan waktu server dalam kalender Jakarta.
        is_rework: isRework,
        use_scale,
        model: baseModel,
        unit_type: unitType || null,
        order_number: orderNumber,
        po_number: poNumber,
        subline: trimmed(subline),
        userid: trimmed(userid),
        shift: trimmed(shift) || null,
        plan: planning,
        sn: trimmed(sn),
        sn_motor: trimmed(sn_motor),
        pcb_odu: trimmed(pcb_odu),
        pcb_wm: trimmed(pcb_wm),
        frame_pcb: trimmed(frame_pcb),
        sn_accessories: trimmed(sn_accessories),
        sn_carton: trimmed(sn_carton),
        pcb_idu: trimmed(pcb_idu),
      },
    });

    res
      .status(201)
      .json({ message: "Data Added Successfully", result: result });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    // console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.put("/edit/:id", async (req, res) => {
  const { id } = req.params;
  const saved = await prisma.registscan.findUnique({ where: { id } });
  if (!saved || saved.deleted_at) return res.status(404).json({ error: "Registrasi tidak ditemukan" });
  const { use_scale = saved.use_scale } = req.body || {};
  if (req.body?.is_rework !== undefined) {
    if (typeof req.body.is_rework !== "boolean") {
      return res.status(400).json({ error: "is_rework harus boolean" });
    }
    if (req.body.is_rework !== saved.is_rework) {
      return res.status(409).json({ error: "Mode registrasi tidak dapat diubah" });
    }
  }
  const {
    model,
    unit_type,
    order_number,
    po_number,
    subline,
    shift,
    plan,
    sn,
    sn_motor,
    pcb_odu,
    pcb_idu,
    pcb_wm,
    frame_pcb,
    sn_carton,
    sn_accessories,
  } = req.body || {};

  const unitType = normalizeUnitType(unit_type);
  const baseModel = trimmed(model);
  const orderNumber = trimmed(order_number);
  const poNumber = trimmed(po_number);

  const missing = Object.entries({
    model: baseModel,
    order_number: orderNumber,
    po_number: poNumber,
    subline: trimmed(subline),
  })
    .filter(([, value]) => value === "")
    .map(([name]) => name);

  if (missing.length > 0) {
    return res.status(400).json({ error: `Harap isi field: ${missing.join(", ")}` });
  }

  let planning = null;
  if (plan !== undefined && plan !== null && String(plan).trim() !== "") {
    planning = Number(plan);
    if (!Number.isInteger(planning) || planning < 0) {
      return res
        .status(400)
        .json({ error: "plan harus berupa angka bulat >= 0" });
    }
  }

  try {
    // Lihat POST /post: kecocokan model + unit_type divalidasi di master model
    const masterModel = await prisma.model.findFirst({
      where: {
        model: baseModel,
        unit_type: unitType || null,
        deleted_at: null,
      },
    });

    if (!masterModel) {
      return res.status(400).json({
        error: `Model ${baseModel}${unitType ? ` (${unitType})` : ""} tidak terdaftar di master model`,
      });
    }

    await getWeightSpec(prisma, { ...masterModel, use_scale });

    const odf = await prisma.bomlist.findMany({
      where: {
        model: baseModel,
        order_number: orderNumber,
        po_number: poNumber,
        deleted_at: null,
      },
    });

    if (odf.length === 0) {
      return res.status(404).json({ error: "Batch tidak ada di bomlist" });
    }

    const result = await prisma.registscan.update({
      where: {
        id: id,
        deleted_at: null,
      },
      data: {
        use_scale: req.body.use_scale,
        model: baseModel,
        unit_type: unitType || null,
        order_number: orderNumber,
        po_number: poNumber,
        subline: trimmed(subline),
        shift: trimmed(shift) || null,
        plan: planning,
        sn: trimmed(sn),
        sn_motor: trimmed(sn_motor),
        pcb_odu: trimmed(pcb_odu),
        pcb_wm: trimmed(pcb_wm),
        frame_pcb: trimmed(frame_pcb),
        sn_accessories: trimmed(sn_accessories),
        sn_carton: trimmed(sn_carton),
        pcb_idu: trimmed(pcb_idu),
      },
    });
    res
      .status(200)
      .json({ message: "data successfully changed", result: result });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    if (error.code === "P2025") return res.status(404).json({ error: "Registrasi tidak ditemukan" });
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.delete("/delete/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await prisma.registscan.update({
      where: { id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    res.status(200).json({ message: "Deleted Successfully", result: result });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Registrasi tidak ditemukan" });
    // console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

module.exports = router;
