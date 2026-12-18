const express = require("express");
const router = express.Router();
const prisma = require("../../lib/prisma");

const redis = require("../config/redis");
const { getWeightSpec, evaluateWeight, canWeigh, reject } = require("../../lib/weight-check");
const { userRole, userDepartment } = require("../../lib/user-role");

router.use((req, res, next) => {
  if (userDepartment(req.user).toLowerCase() === "qc" && (!["GET", "HEAD"].includes(req.method) || !/^\/history\/?$/.test(req.path))) {
    return res.status(403).json({ error: "QC hanya dapat mengakses data rework" });
  }
  next();
});

// Field scan yang dikenal POST /post. Field di luar daftar ini tidak lagi ikut
// masuk ke query Prisma maupun ke pembandingan akurasi — dulu satu kolom asing
// (mis. header lama "sn_box") membuat request gagal 500. Sebagai gantinya kolom
// yang tidak dikenal dilaporkan balik ke client supaya template yang salah
// tetap kelihatan.
const SCAN_FIELDS = [
  "sn",
  "sn_motor",
  "pcb_idu",
  "pcb_odu",
  "pcb_wm",
  "frame_pcb",
  "sn_carton",
  "sn_accessories",
];

// Semua pembandingan nama line lewat helper ini: spasi ujung dibuang dan huruf
// disamakan besar-kecilnya, supaya "line idu assy input " tidak jadi line lain.
const normalizeLine = (value) => String(value ?? "").trim().toUpperCase();

// Batas akurasi scan (%): di bawah ini dianggap bukan unit yang sama.
const MIN_ACCURATION_PERCENT = 5;

const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value ?? "",
  );

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  throw error;
};

function scanTemplate(registration, key) {
  const sample = registration[key]?.trim();
  return sample === "-" ? "" : sample;
}

function validateScan(searchField, valueRegist) {
  const active = SCAN_FIELDS.filter((key) => scanTemplate(valueRegist, key));
  if (!active.length) badRequest("Isi minimal satu contoh barcode di registrasi sebelum scan");
  for (const key of active) {
    const value = searchField[key];
    const label = key === "sn_accessories" ? "SN aksesoris" : key;
    if (!value || value === "-") badRequest(`${label} wajib diisi sesuai registrasi`);
    if (key === "sn" && /[%$#@!%*^]/.test(value)) badRequest("SN mengandung karakter tidak valid");
    const sample = scanTemplate(valueRegist, key);
    const regist = valueRegist.is_rework ? sample.toUpperCase() : sample;
    if (value.length !== regist.length) badRequest(`Panjang ${label} harus ${regist.length} karakter`);
    let matches = 0;
    for (let i = 0; i < regist.length; i++) {
      if (regist[i] === value[i]) matches++;
    }
    const accuration = (matches / regist.length) * 100;
    if (accuration <= MIN_ACCURATION_PERCENT) {
      badRequest(
        `Akurasi scan tidak sama butuh lebih ${MIN_ACCURATION_PERCENT}%, akurasi ${key}:  ${accuration.toFixed(2)}%`,
      );
    }
  }
}

async function checkReworkDuplicate(tx, idRegist, fields, excludeId) {
  const duplicate = await tx.rework_data.findFirst({
    where: {
      id_regist: idRegist,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: SCAN_FIELDS.filter((key) => fields[key]).map((key) => ({
        [key]: { equals: fields[key], mode: "insensitive" },
      })),
    },
  });
  if (duplicate) badRequest("Double scan di satu regist rework");
}

async function findScanRecord(id) {
  if (!isUuid(id)) return null;
  for (const name of ["recordscan", "rework_data"]) {
    const record = await prisma[name].findUnique({ where: { id } });
    if (!record) continue;
    const registration = await prisma.registscan.findFirst({
      where: { id: record.id_regist, deleted_at: null },
    });
    if (registration && registration.is_rework === (name === "rework_data")) {
      return { record, registration, name };
    }
  }
  return null;
}

router.get("/scan", async (req, res) => {
  const idRegist = req.headers.idregist;

  if (idRegist === undefined || idRegist === null || !idRegist) {
    return res.status(404).json({ error: "tidak ada id regist" });
  }

  try {
    // validasi dari regist
    const resRegistScan = await prisma.registscan.findFirst({
      where: {
        id: idRegist,
        deleted_at: null,
      },
    });

    if (!resRegistScan) {
      return res.status(404).json({ error: "tidak ada id regist" });
    }

    const scans = resRegistScan.is_rework ? prisma.rework_data : prisma.recordscan;
    const [total, last] = await Promise.all([
      scans.count({ where: { id_regist: idRegist } }),
      scans.findFirst({
        where: { id_regist: idRegist },
        orderBy: { timestamps: "desc" },
      }),
    ]);

    const registPoNumber = resRegistScan.po_number?.trim() || null;

    // registscan.model sudah berisi model dasar (tipe unit ada di kolom
    // unit_type), jadi BOM bisa dicocokkan persis tanpa memotong string.
    const resBomlist = await prisma.bomlist.findMany({
      where: {
        model: resRegistScan.model.trim(),
        order_number: resRegistScan.order_number.trim(),
        po_number: registPoNumber,
        deleted_at: null,
      },
    });

    const cleanBomlist = resBomlist.map((item) => {
      const filterd = {};
      for (const key in item) {
        const value = item[key];
        if (value !== "" && value !== null && value !== undefined) {
          filterd[key] = value;
        }
      }
      return filterd;
    });

    res.status(200).json({
      validation: resRegistScan,
      total,
      last,
      bomlist: cleanBomlist,
      weight_spec: await getWeightSpec(prisma, resRegistScan),
    });
  } catch (error) {
    // console.error(error);
    res.status(error.status || 500).json({ error: error.status ? error.message : "Internal Server Error" });
  }
});

router.get("/dashboard", async (req, res) => {
  const { keyword } = req.query;
  const cacheKey = `dashboardUphAC:keyword=${keyword}`;

  // sanitasi keyword sebelum masuk string SQL (cegah SQL injection),
  // escape kutip tunggal + buang backslash/NUL — hanya untuk literal string
  const kw = String(keyword ?? "")
    .replace(/\\/g, "")
    .replace(/\0/g, "")
    .replace(/'/g, "''");

  const cached = await redis.get(cacheKey);

  if (cached) {
    return res.status(200).json(JSON.parse(cached));
  }

  // Semua bucket tanggal & jam mengikuti zona pabrik (Asia/Jakarta), bukan
  // timezone proses Node maupun session timezone PostgreSQL.
  const JAKARTA_TZ = "Asia/Jakarta";

  // Ambil tanggal (YYYY-MM-DD) + jam (0-23) menurut Asia/Jakarta
  const jakartaParts = (date) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: JAKARTA_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const value = (type) => parts.find((part) => part.type === type)?.value;
    return {
      date: `${value("year")}-${value("month")}-${value("day")}`,
      // sebagian ICU mengembalikan "24" untuk tengah malam -> normalkan ke 0
      hour: Number(value("hour")) % 24,
    };
  };

  // Geser tanggal (YYYY-MM-DD) tanpa terpengaruh timezone lokal proses
  const shiftDate = (dateStr, days) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days))
      .toISOString()
      .slice(0, 10);
  };

  // Rentang setengah terbuka [00:00 hari ini, 00:00 besok) menurut Asia/Jakarta.
  // Sengaja berupa perbandingan rentang (bukan rgs.timestamps::date) supaya
  // index pada kolom timestamps tetap terpakai.
  const dayRange = (dateStr, column) => {
    const next = shiftDate(dateStr, 1);
    return `(${column} >= TIMESTAMP '${dateStr} 00:00:00'
      AND ${column} < TIMESTAMP '${next} 00:00:00')`;
  };

  // Jam (0-23) WIB dari waktu scan, dipakai sebagai bucket UPH per jam
  const WIB_HOUR = "EXTRACT(HOUR FROM rcs.timestamps)::int";

  const { date: todayStr, hour } = jakartaParts(new Date());
  const yesterdayStr = shiftDate(todayStr, -1);
  const tomorrowStr = shiftDate(todayStr, 1);

  let query;
  let whereClause1 = ``;
  let whereClause2 = ``;
  let whereClause3 = ``;

  if (keyword) {
    whereClause1 = `
    aln.line = UPPER('${kw}') AND
    rgs.shift = '1'
    AND ${dayRange(todayStr, "rgs.timestamps")}`;

    whereClause2 = `
  	aln.line = UPPER('${kw}')
	AND
	${dayRange(todayStr, "rgs.timestamps")}
	AND
  ( 
	  ( rgs.shift = '1' AND EXTRACT(HOUR FROM rcs.timestamps) >= 7 )
	  OR
	  (rgs.shift = '2' AND EXTRACT(HOUR FROM rcs.timestamps) >= 16 )
  )
    `;

    whereClause3 = `
  rgs.subline = '${kw}'
	AND
  ( 
    ( 
      rgs.shift = '2' AND EXTRACT(HOUR FROM rcs.timestamps) >= 16
    AND
      ${dayRange(yesterdayStr, "rgs.timestamps")} 
    )
      OR
    (
        rgs.shift = '2' AND EXTRACT(HOUR FROM rcs.timestamps) >= 0
      AND
      ${dayRange(todayStr, "rgs.timestamps")}
    )
  )
    `;
  } else {
    whereClause1 = `
    rgs.shift = '1'
    AND ${dayRange(todayStr, "rgs.timestamps")}`;

    whereClause2 = `
	${dayRange(todayStr, "rgs.timestamps")}
	AND
  ( 
	  ( rgs.shift = '1' AND EXTRACT(HOUR FROM rcs.timestamps) >= 7 )
	  OR
	  (rgs.shift = '2' AND EXTRACT(HOUR FROM rcs.timestamps) >= 16 )
  )
    `;

    whereClause3 = `
    ( 
      rgs.shift = '2' AND EXTRACT(HOUR FROM rcs.timestamps) >= 16
    AND
      ${dayRange(yesterdayStr, "rgs.timestamps")} 
    )
      OR
    (
        rgs.shift = '2' AND EXTRACT(HOUR FROM rcs.timestamps) >= 0
      AND
      ${dayRange(todayStr, "rgs.timestamps")}
    )
    `;
  }

  let subline;

  try {
    if (hour >= 7 && hour < 16) {
      subline = await prisma.$queryRaw`
    SELECT 
      rgs.subline
      FROM registscan AS rgs
      JOIN recordscan AS rcs ON rgs.id = rcs.id_regist::uuid AND NOT rgs.is_rework
    WHERE 
      rgs.shift = '1'
      AND rgs.timestamps >= ${todayStr}::timestamp
      AND rgs.timestamps < ${tomorrowStr}::timestamp
    GROUP BY rgs.subline
      `;

      query = `
        SELECT 
          suph.uph AS suph,
          rgs.subline,
          rgs.model,
          rgs.unit_type,
            ${WIB_HOUR} AS jam,
            COUNT(*)::INT AS total
        FROM registscan AS rgs
        JOIN recordscan AS rcs
            ON rgs.id = rcs.id_regist::uuid AND NOT rgs.is_rework
        JOIN model AS mdl
          ON mdl.model ILIKE rgs.model
        -- IS NOT DISTINCT FROM, bukan "=": kategori tanpa unit_type (mis.
        -- Washing Machine) menyimpan NULL, dan NULL = NULL tidak pernah true
        -- sehingga barisnya akan hilang dari dashboard.
        AND mdl.unit_type IS NOT DISTINCT FROM rgs.unit_type
        JOIN line AS aln
          ON aln.line ILIKE rgs.subline
        LEFT JOIN (
          SELECT DISTINCT model, line, uph
          FROM uph
        ) AS suph
        ON suph.model = mdl.id
        AND suph.line = aln.id
        WHERE
            ${whereClause1}
        GROUP BY rgs.model, rgs.unit_type, jam, rgs.subline, suph.uph
        ORDER BY jam, rgs.model, rgs.subline;
  `;
    } else if (hour >= 16 && hour <= 24) {
      subline = await prisma.$queryRaw`
    SELECT 
      rgs.subline
      FROM registscan AS rgs
      JOIN recordscan AS rcs ON rgs.id = rcs.id_regist::uuid AND NOT rgs.is_rework
    WHERE 
    (
      rgs.shift = '1' OR rgs.shift = '2'
    )
    AND rgs.timestamps >= ${todayStr}::timestamp
    AND rgs.timestamps < ${tomorrowStr}::timestamp
    GROUP BY rgs.subline
    `;
      query = `
        SELECT 
          suph.uph AS suph,
          rgs.subline,
          rgs.model,
          rgs.unit_type,
            ${WIB_HOUR} AS jam,
            COUNT(*)::INT AS total
        FROM registscan AS rgs
        JOIN recordscan AS rcs
            ON rgs.id = rcs.id_regist::uuid AND NOT rgs.is_rework
        JOIN model AS mdl
          ON mdl.model ILIKE rgs.model
        -- IS NOT DISTINCT FROM, bukan "=": kategori tanpa unit_type (mis.
        -- Washing Machine) menyimpan NULL, dan NULL = NULL tidak pernah true
        -- sehingga barisnya akan hilang dari dashboard.
        AND mdl.unit_type IS NOT DISTINCT FROM rgs.unit_type
        JOIN line AS aln
          ON aln.line ILIKE rgs.subline
        LEFT JOIN (
          SELECT DISTINCT model, line, uph
          FROM uph
        ) AS suph
        ON suph.model = mdl.id
        AND suph.line = aln.id
        WHERE
            ${whereClause2}
        GROUP BY rgs.model, rgs.unit_type, jam, rgs.subline, suph.uph
        ORDER BY jam, rgs.model, rgs.subline;
        `;
    } else {
      subline = await prisma.$queryRaw`
    SELECT 
      rgs.subline
      FROM registscan AS rgs
      JOIN recordscan AS rcs ON rgs.id = rcs.id_regist::uuid AND NOT rgs.is_rework
    WHERE 
    ( 
      rgs.shift = '2'
      AND rgs.timestamps >= ${todayStr}::timestamp
      AND rgs.timestamps < ${tomorrowStr}::timestamp
    )
    OR 
    (
      rgs.shift = '2' 
      AND rgs.timestamps >= ${yesterdayStr}::timestamp
      AND rgs.timestamps < ${todayStr}::timestamp
      AND EXTRACT(HOUR FROM rcs.timestamps) >= 16
    )
    GROUP BY rgs.subline
      `;

      query = `
        SELECT 
          suph.uph AS suph,
          rgs.subline,
          rgs.model,
          rgs.unit_type,
            ${WIB_HOUR} AS jam,
            COUNT(*)::INT AS total
        FROM registscan AS rgs
        JOIN recordscan AS rcs
            ON rgs.id = rcs.id_regist::uuid AND NOT rgs.is_rework
        JOIN model AS mdl
          ON mdl.model ILIKE rgs.model
        -- IS NOT DISTINCT FROM, bukan "=": kategori tanpa unit_type (mis.
        -- Washing Machine) menyimpan NULL, dan NULL = NULL tidak pernah true
        -- sehingga barisnya akan hilang dari dashboard.
        AND mdl.unit_type IS NOT DISTINCT FROM rgs.unit_type
        JOIN line AS aln
          ON aln.line ILIKE rgs.subline
        LEFT JOIN (
          SELECT DISTINCT model, line, uph
          FROM uph
        ) AS suph
        ON suph.model = mdl.id
        AND suph.line = aln.id
        WHERE
            ${whereClause3}
        GROUP BY rgs.model, rgs.unit_type, jam, rgs.subline, suph.uph
        ORDER BY jam, rgs.model, rgs.subline;
  `;
    }

    // use dinamis query for queryRawUnsafe
    const result = await prisma.$queryRawUnsafe(query);
    // function filter from data uph
    const validUph = [
      { start: 7, end: 8, time: 7 },
      { start: 8, end: 9, time: 8 },
      { start: 9, end: 10, time: 9 },
      { start: 10, end: 11, time: 10 },
      { start: 11, end: 12, time: 11 },
      { start: 12, end: 13, time: 12 },
      { start: 13, end: 14, time: 13 },
      { start: 14, end: 15, time: 14 },
      { start: 15, end: 16, time: 15 },
      { start: 16, end: 17, time: 16 },
      { start: 17, end: 18, time: 17 },
      { start: 18, end: 19, time: 18 },
      { start: 19, end: 20, time: 19 },
      { start: 20, end: 21, time: 20 },
      { start: 21, end: 22, time: 21 },
      { start: 22, end: 23, time: 22 },
      { start: 23, end: 24, time: 23 },
      { start: 0, end: 1, time: 24 },
      { start: 1, end: 2, time: 1 },
      { start: 2, end: 3, time: 2 },
      { start: 3, end: 4, time: 3 },
      { start: 4, end: 5, time: 4 },
      { start: 5, end: 6, time: 5 },
      { start: 6, end: 7, time: 6 },
    ];

    const grouped = result.reduce((acc, { suph, model, unit_type, jam, total }) => {
      const hourBucket = Number(jam);

      // IDU dan ODU punya baris & target UPH sendiri, jadi dikelompokkan per
      // (model, unit_type) dan ditampilkan lagi sebagai satu string model.
      const key = unit_type ? `${model} (${unit_type})` : model;

      // kalau model belum ada di acc, inisialisasi
      if (!acc[key]) {
        acc[key] = { suph: suph, total: 0 };
      }

      // tambahkan per jam
      acc[key][hourBucket] = (acc[key][hourBucket] || 0) + total;

      // tambahkan total keseluruhan
      acc[key].total += total;

      return acc;
    }, {});

    const outputs = Object.entries(grouped).map(([model, uphRecords]) => {
      const uph = validUph.map(({ time }) => {
        // tengah malam tetap dilabeli "24" (akhir timeline shift),
        // tapi datanya ada di bucket jam 0
        const bucket = time === 24 ? 0 : time;
        return { time, record: String(uphRecords[bucket] || 0) };
      });
      return {
        model: model,
        uph,
        suph: uphRecords.suph,
        total: uphRecords.total || 0,
      };
    });

    const reverseOutputs = outputs.reverse();

    const finishResult = {
      data: reverseOutputs,
      subline,
    };

    await redis.set(cacheKey, JSON.stringify(finishResult), { EX: 60 });
    res.status(200).json(finishResult);
  } catch (error) {
    // console.log(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/history", async (req, res) => {
  const { page = 1, limit, keyword = "" } = req.query;

  const idRegist = req.headers.idregist;
  const isIdRegistUuid = isUuid(idRegist);
  const resultRegist = isIdRegistUuid
    ? await prisma.registscan.findFirst({ where: { id: idRegist, deleted_at: null } })
    : null;

  if (!resultRegist) {
    return res.status(404).json({ error: "Registrasi tidak ditemukan" });
  }
  if (userDepartment(req.user).toLowerCase() === "qc" && resultRegist.is_rework !== true) {
    return res.status(403).json({ error: "QC hanya dapat mengakses data rework" });
  }
  const scans = resultRegist.is_rework ? prisma.rework_data : prisma.recordscan;
  const isKeywordUuid = isUuid(keyword);

  const where = keyword
    ? {
        AND: [
          { id_regist: { contains: idRegist, mode: "insensitive" } },
          {
            OR: [
              isKeywordUuid ? { id: { equals: keyword } } : undefined,
              { sn: { contains: keyword, mode: "insensitive" } },
              { sn_carton: { contains: keyword, mode: "insensitive" } },
              { pcb_idu: { contains: keyword, mode: "insensitive" } },
              { pcb_odu: { contains: keyword, mode: "insensitive" } },
              { pcb_wm: { contains: keyword, mode: "insensitive" } },
              { frame_pcb: { contains: keyword, mode: "insensitive" } },
              { sn_motor: { contains: keyword, mode: "insensitive" } },
              { sn_accessories: { contains: keyword, mode: "insensitive" } },
            ].filter(Boolean),
          },
        ],
      }
    : {
        AND: [
          { id_regist: { contains: idRegist, mode: "insensitive" } },
          {
            OR: [
              isKeywordUuid ? { id: { equals: keyword } } : undefined,
              { sn: { contains: keyword, mode: "insensitive" } },
              { sn_carton: { contains: keyword, mode: "insensitive" } },
              { pcb_idu: { contains: keyword, mode: "insensitive" } },
              { pcb_odu: { contains: keyword, mode: "insensitive" } },
              { pcb_wm: { contains: keyword, mode: "insensitive" } },
              { frame_pcb: { contains: keyword, mode: "insensitive" } },
              { sn_motor: { contains: keyword, mode: "insensitive" } },
              { sn_accessories: { contains: keyword, mode: "insensitive" } },
            ].filter(Boolean),
          },
        ],
      };

  const queryOptions = {
    where,
    orderBy: {
      timestamps: "desc",
    },
  };

  if (limit) {
    const skip = (Number(page) - 1) * Number(limit);
    queryOptions.skip = skip;
    queryOptions.take = Number(limit);
  }

  const total = await scans.count({ where });
  const result = await scans.findMany(queryOptions);
  return res.status(200).json({
    data: result,
    validation: resultRegist,
    currentPages: Number(page),
    total,
    totalPages: limit ? Math.ceil(total / Number(limit)) : 1,
  });
});

router.put("/scale-mode", async (req, res) => {
  const { id_regist, use_scale } = req.body || {};
  if (!isUuid(id_regist) || typeof use_scale !== "boolean") {
    return res.status(400).json({ error: "Registrasi dan status timbangan wajib diisi" });
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "registscan" WHERE "id" = ${id_regist}::uuid FOR UPDATE`;
      const registration = await tx.registscan.findFirst({ where: { id: id_regist, deleted_at: null } });
      if (!registration) reject("Registrasi tidak ditemukan", 404);
      canWeigh(req.user, registration);
      const weight_spec = await getWeightSpec(tx, { ...registration, use_scale });
      await tx.registscan.update({ where: { id: id_regist }, data: { use_scale } });
      return { use_scale, weight_spec };
    });
    return res.json(result);
  } catch (error) {
    if (!error.status) console.error(error);
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Gagal mengubah status timbangan",
    });
  }
});

router.post("/weight-check", async (req, res) => {
  const { id_regist, request_id, measurement } = req.body || {};
  if (!isUuid(id_regist) || !isUuid(request_id)) {
    return res.status(400).json({ error: "id_regist dan request_id UUID wajib diisi" });
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "registscan" WHERE "id" = ${id_regist}::uuid FOR UPDATE`;
      const registration = await tx.registscan.findUnique({ where: { id: id_regist } });
      if (!registration) reject("Registrasi tidak ditemukan", 404);
      canWeigh(req.user, registration);
      const spec = await getWeightSpec(tx, registration);
      if (!spec) reject("Timbangan tidak diaktifkan untuk registrasi ini", 409);
      const existing = await tx.weight_check.findUnique({ where: { id: request_id } });
      if (existing) {
        if (existing.id_regist !== id_regist || existing.operator_id !== req.user.id || existing.raw !== measurement?.raw) {
          reject("request_id sudah digunakan untuk penimbangan lain", 409);
        }
        return existing;
      }
      const { value, verdict } = evaluateWeight(measurement, spec);
      return tx.weight_check.create({ data: {
        id: request_id, id_regist, operator_id: req.user.id,
        model: registration.model, unit_type: registration.unit_type,
        station: registration.subline, spec_revision: spec.revision,
        min_kg: spec.min, max_kg: spec.max, measured_kg: value,
        raw: measurement.raw, verdict,
      } });
    });
    return res.status(200).json({ data: result });
  } catch (error) {
    if (error.code === "P2002") return res.status(409).json({ error: "request_id sudah digunakan; ulangi permintaan asli" });
    if (!error.status) console.error(error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Gagal menyimpan penimbangan" });
  }
});

router.post("/post", async (req, res) => {
  // pn_carton berasal dari template upload dan memang tidak dipakai. Kolom lain
  // yang tidak dikenal dicatat, bukan dibiarkan masuk ke query.
  const body = req.body || {};
  const { id_regist } = body;

  const ignoredFields = Object.keys(body).filter(
    (key) =>
      !["id_regist", "pn_carton", "weight_check_id", "measurement"].includes(key) && !SCAN_FIELDS.includes(key),
  );

  if (!isUuid(id_regist)) {
    return res.status(400).json({ error: "id_regist wajib diisi" });
  }

  try {
    // check subline is packing
    let marge = {};
    let brandtv = "";
    let valueRegist = null;

    const txResult = await prisma.$transaction(async (tx) => {
      // query 1
      await tx.$queryRaw`
      SELECT "id" FROM "registscan"
      WHERE "id" = ${id_regist}::uuid
      FOR UPDATE
    `;

      // get regist
      valueRegist = await tx.registscan.findUnique({
        where: {
          id: id_regist,
        },
      });

      if (!valueRegist) {
        const err = new Error("id_regist tidak ditemukan");
        err.status = 400;
        throw err;
      }

      const searchField = {};
      for (const key of SCAN_FIELDS) {
        if (!scanTemplate(valueRegist, key)) continue;
        const value = String(body[key] ?? "").trim();
        searchField[key] = valueRegist.is_rework ? value.toUpperCase() : value;
      }
      if (valueRegist.use_scale) canWeigh(req.user, valueRegist);
      let weightCheck;
      if (body.weight_check_id !== undefined || body.measurement !== undefined) {
        const spec = await getWeightSpec(tx, valueRegist);
        if (!spec) reject("Timbangan dinonaktifkan; muat ulang halaman", 409);
        if (!isUuid(body.weight_check_id)) reject("Timbang dan konfirmasi berat sebelum menyimpan");
        weightCheck = await tx.weight_check.findUnique({ where: { id: body.weight_check_id } });
        if (!weightCheck || weightCheck.id_regist !== id_regist || weightCheck.operator_id !== req.user.id ||
          weightCheck.verdict !== "PASS" || weightCheck.spec_revision !== spec.revision ||
          weightCheck.model !== valueRegist.model || weightCheck.unit_type !== valueRegist.unit_type ||
          weightCheck.station !== valueRegist.subline) reject("Penimbangan tidak cocok; timbang ulang");
        if (weightCheck.scan_id) {
          const saved = await (valueRegist.is_rework ? tx.rework_data : tx.recordscan)
            .findUnique({ where: { id: weightCheck.scan_id } });
          if (!saved ||
            SCAN_FIELDS.some((key) => (saved[key] || "") !== (searchField[key] || "").toUpperCase())) {
            reject("Penimbangan sudah digunakan untuk scan lain", 409);
          }
          return { created: saved, unit: saved, model: valueRegist.model, po: valueRegist.po_number, odf: valueRegist.order_number };
        }
        if (Date.now() - weightCheck.created_at.getTime() > 60000) reject("Konfirmasi berat kedaluwarsa; timbang ulang");
        const checked = evaluateWeight(body.measurement, spec);
        if (checked.verdict !== "PASS" || checked.value !== Number(weightCheck.measured_kg)) {
          reject("Berat berubah atau di luar batas; timbang ulang");
        }

      }

      brandtv = await tx.model.findFirst({
        where: {
          model: valueRegist.model,
          unit_type: valueRegist.unit_type,
        },
      });

      const currentLine = normalizeLine(valueRegist.subline);
      validateScan(searchField, valueRegist);

      const scans = valueRegist.is_rework ? tx.rework_data : tx.recordscan;
      if (valueRegist.is_rework) {
        await checkReworkDuplicate(tx, id_regist, searchField);
      } else if (searchField.sn) {
        // Cross-line checks need a unit serial number.
        const allSubline = await tx.$queryRaw`
          SELECT rgs.subline, rcs.sn
          FROM registscan AS rgs
          JOIN recordscan AS rcs
          ON rgs.id = rcs.id_regist::uuid AND NOT rgs.is_rework
          WHERE rcs.sn = ${searchField.sn.trim().toUpperCase()}
        `;

        // Validasi line lama memakai pola nama line yang sudah ditetapkan di
        // proses produksi, termasuk rangkaian Washing Machine.
        const linePatterns = [
          "IDU ASSY INPUT",
          "IDU ASSY OUTPUT",
          "ODU ASSY INPUT",
          "ODU ASSY OUTPUT",
          "IDU TESTING INPUT",
          "IDU TESTING OUTPUT",
          "ODU TESTING INPUT",
          "ODU TESTING OUTPUT",
          "IDU PACKING INPUT",
          "IDU PACKING OUTPUT",
          "ODU PACKING INPUT",
          "ODU PACKING OUTPUT",
          "WM ASSY INPUT",
          "WM ASSY PCB",
          "WM PACKING INPUT",
          "WM PACKING OUTPUT",
        ];

        const checkDoubleScan = (linePattern) => {
          if (
            currentLine.includes(linePattern) &&
            allSubline.some((e) => normalizeLine(e.subline).includes(linePattern))
          ) {
            const found = allSubline.find((e) =>
              normalizeLine(e.subline).includes(linePattern),
            );
            badRequest("Double Scan di " + (found?.subline || linePattern));
          }
        };

        linePatterns.forEach(checkDoubleScan);

        // Validasi line lama berjalan saat masuk proses packing.
        if (currentLine.includes("PACKING")) {
          // search order number & model on registscan
          const searchRegist = await tx.registscan.findMany({
            select: { subline: true, sn: true },
            where: {
              is_rework: false,
              order_number: valueRegist.order_number,
              model: valueRegist.model,
              po_number: valueRegist.po_number,
              subline: {
                startsWith: valueRegist.subline.slice(0, 6),
                mode: "insensitive",
              },
            },
          });

          // Cek apakah unit terlewat scan di line sebelumnya.
          const checkMissedScan = (linePattern) => {
            if (
              searchRegist.some((e) =>
                scanTemplate(e, "sn") && normalizeLine(e.subline).includes(linePattern),
              ) &&
              !allSubline.some((e) =>
                normalizeLine(e.subline).includes(linePattern),
              )
            ) {
              badRequest(`unit terlewat scan kembali di ${linePattern}`);
            }
          };

          linePatterns
            // Line aktif belum punya record saat validasi dijalankan.
            .filter(
              (linePattern) =>
                !currentLine.includes(linePattern) &&
                !linePattern.endsWith("PACKING OUTPUT"),
            )
            .forEach(checkMissedScan);

          // mencari mainboard, panel2, atau bplane berdasarkan sn tertentu
          const materialCheck = await tx.recordscan.findMany({
            where: {
              sn: { equals: searchField.sn, mode: "insensitive" },
              OR: [
                { sn_carton: { not: null } },
                { pcb_idu: { not: null } },
                { pcb_odu: { not: null } },
                { pcb_wm: { not: null } },
                { frame_pcb: { not: null } },
                { sn_motor: { not: null } },
                { sn_accessories: { not: null } },
              ],
            },
          });

          // join array
          marge = materialCheck.reduce((acc, item) => {
            for (const key in item) {
              if ((!acc[key] || acc[key] === "") && item[key]) {
                acc[key] = item[key];
              }
            }
            return acc;
          }, {});
        }
      }

      if (!valueRegist.is_rework) {
        const optionWhere = [];
        // check scan result
        for (let key in searchField) {
          const value = searchField[key];
          if (value !== undefined && value !== null && value !== "") {
            // push when has value
            optionWhere.push({
              [key]: { contains: value, mode: "insensitive" },
            });
          }
        }

        // query 2 cek double sn by po
        const checkSN = await tx.recordscan.findMany({
          where: {
            AND: [
              { id_regist: { contains: id_regist, mode: "insensitive" } },
              {
                OR: optionWhere,
              },
            ],
          },
        });

        // check double sn material
        if (checkSN.length > 0) {
          let sameValue = "";
          for (let key in searchField) {
            const value = searchField[key];

            if (
              value === checkSN[0][key] &&
              value !== undefined &&
              value !== "" &&
              value !== null
            ) {
              sameValue = [key];
            }
          }
          badRequest(`Double scan ${sameValue} di satu regist`);
        }

      }

      // query 3
      const created = await scans.create({
        data: {
          // Default database menyimpan waktu scan dalam kalender Jakarta.
          id_regist: id_regist,
          sn: searchField.sn?.toUpperCase() ?? null,
          sn_carton: (searchField.sn_carton || "").toUpperCase(),
          pcb_idu: (searchField.pcb_idu || "").toUpperCase(),
          pcb_odu: (searchField.pcb_odu || "").toUpperCase(),
          pcb_wm: (searchField.pcb_wm || "").toUpperCase(),
          frame_pcb: (searchField.frame_pcb || "").toUpperCase(),
          sn_motor: (searchField.sn_motor || "").toUpperCase(),
          sn_accessories: (searchField.sn_accessories || "").toUpperCase(),
        },
      });

      if (weightCheck) await tx.weight_check.update({
        where: { id: weightCheck.id }, data: { scan_id: created.id, sn: created.sn },
      });

      return {
        unit: valueRegist.is_rework ? created : marge,
        brand: brandtv ? brandtv.brand : null,
        po: valueRegist.po_number,
        odf: valueRegist.order_number,
        model: valueRegist.model,
        created,
      };
    });

    return res.status(201).json({
      message: "Data Added Successfully",
      data: txResult.created,
      unit: txResult.unit,
      brand: txResult.brand,
      po: txResult.po,
      odf: txResult.odf,
      model: txResult.model,
      // kolom yang dikirim tapi tidak dikenal: template usang / salah ketik
      ...(ignoredFields.length > 0 ? { ignored_fields: ignoredFields } : {}),
    });
  } catch (err) {
    if (err?.code === "P2002") {
      return res.status(409).json({
        error: "Double scan di satu regist",
      });
    }
    if (!err.status || err.status >= 500) console.error(err);
    return res.status(err.status || 500).json({
      error: err.message || "Internal Server Error",
    });
  }
});

router.put("/edit/:id", async (req, res) => {
  const { id } = req.params;
  const saved = await findScanRecord(id);
  if (!saved) return res.status(404).json({ error: "Data scan tidak ditemukan" });
  if (await prisma.weight_check.findUnique({ where: { scan_id: id } })) {
    return res.status(409).json({ error: "Scan dengan audit berat tidak dapat diedit; lakukan proses koreksi" });
  }
  if (saved.registration.is_rework) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "registscan"
          WHERE "id" = ${saved.registration.id}::uuid FOR UPDATE`;
        const registration = await tx.registscan.findUnique({ where: { id: saved.registration.id } });
        const record = await tx.rework_data.findUnique({ where: { id } });
        if (!record || !registration) {
          const error = new Error("Data scan tidak ditemukan");
          error.status = 404;
          throw error;
        }
        const fields = Object.fromEntries(SCAN_FIELDS
          .filter((key) => scanTemplate(registration, key))
          .map((key) => [key, String(req.body?.[key] ?? record[key] ?? "").trim().toUpperCase()]));
        validateScan(fields, registration);
        await checkReworkDuplicate(tx, saved.registration.id, fields, id);
        return tx.rework_data.update({ where: { id }, data: fields });
      });
      return res.status(200).json({ message: "data update successful", data: result });
    } catch (error) {
      return res.status(error.code === "P2002" ? 409 : error.status || 500)
        .json({ error: error.code === "P2002" ? "Double scan di satu regist rework" : error.message });
    }
  }
  const fields = Object.fromEntries(SCAN_FIELDS
    .filter((key) => scanTemplate(saved.registration, key))
    .map((key) => [key, String(req.body?.[key] ?? saved.record[key] ?? "").trim()]));
  try {
    validateScan(fields, saved.registration);
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message });
  }
  const { sn, ...handleRequest } = fields;
  const optionWhere = [];

  for (let key in handleRequest) {
    const value = handleRequest[key];
    if (value !== undefined && value !== null && value !== "") {
      optionWhere.push({ [key]: { equals: value } });
    }
  }

  const excludeConditions = [];
  if (isUuid(id)) {
    excludeConditions.push({ id: { equals: id } });
  }
  if (sn) excludeConditions.push({ sn: { contains: sn, mode: "insensitive" } });

  const checkUnit = await prisma.recordscan.findMany({
    where: {
      NOT: excludeConditions,
      OR: optionWhere,
    },
  });

  if (checkUnit.length > 0) {
    return res.status(400).json({ error: "Double scan di satu regist" });
  }
  try {
    const result = await prisma.recordscan.update({
      where: {
        id: id,
      },
      data: {
        sn: sn,
        sn_motor: handleRequest.sn_motor,
        pcb_idu: handleRequest.pcb_idu,
        pcb_odu: handleRequest.pcb_odu,
        pcb_wm: handleRequest.pcb_wm,
        frame_pcb: handleRequest.frame_pcb,
        sn_accessories: handleRequest.sn_accessories,
        sn_carton: handleRequest.sn_carton,
      },
    });
    res.status(200).json({ message: "data update successful", data: result });
  } catch (error) {
    console.error(error);
    res.status(500).json("Internal Server Error");
  }
});

router.delete("/delete/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const saved = await findScanRecord(id);
    if (!saved) {
      return res.status(404).json({ error: "Data scan tidak ditemukan" });
    }
    // Keep the historical scan UUID on the audit so its PASS cannot be reused.
    const result = await prisma[saved.name].delete({ where: { id } });
    return res
      .status(200)
      .json({ result: result, message: "Deleted Succesfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/total-po-scan", async (req, res) => {
  const { page = 1, limit = 10, keyword = "" } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  try {
    const searchKeyword = String(keyword ?? "");
    const result = await prisma.$queryRaw`
      SELECT
        rgs.model,
        rgs.unit_type,
        rgs.order_number,
        rgs.po_number,
        rgs.subline,
        COUNT(*)::int AS countsubline
      FROM recordscan AS rcd
      JOIN registscan AS rgs ON rcd.id_regist::uuid = rgs.id AND NOT rgs.is_rework
      WHERE ${searchKeyword} = ''
        OR rcd.sn = ${searchKeyword}
        OR rcd.pcb_wm = ${searchKeyword}
        OR rcd.frame_pcb = ${searchKeyword}
        OR rgs.order_number = ${searchKeyword}
        OR rgs.po_number = ${searchKeyword}
        OR rgs.model = ${searchKeyword}
        OR rgs.subline = ${searchKeyword}
      GROUP BY rgs.model, rgs.unit_type, rgs.subline, rgs.po_number, rgs.order_number
      OFFSET ${skip} LIMIT ${Number(limit)}
    `;

    const count = await prisma.$queryRaw`
      SELECT COUNT(*)::int AS total
      FROM (
        SELECT 1
        FROM recordscan AS rcd
        JOIN registscan AS rgs ON rcd.id_regist::uuid = rgs.id AND NOT rgs.is_rework
        WHERE ${searchKeyword} = ''
          OR rcd.sn = ${searchKeyword}
          OR rcd.pcb_wm = ${searchKeyword}
          OR rcd.frame_pcb = ${searchKeyword}
          OR rgs.order_number = ${searchKeyword}
          OR rgs.po_number = ${searchKeyword}
          OR rgs.model = ${searchKeyword}
          OR rgs.subline = ${searchKeyword}
        GROUP BY rgs.model, rgs.unit_type, rgs.subline, rgs.po_number, rgs.order_number
      ) AS subquery
    `;

    const total = Number(count[0]?.total ?? 0);
    const resultIndex = result.map((item, index) => ({
      ...item,
      index: skip + index + 1,
    }));

    res.status(200).json({
      data: resultIndex,
      total: Number(total),
      currentPages: Number(page),
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error(`Handling Error count total po scan: ${error.message}`);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/export-scan-history", async (req, res) => {
  const { model, order_number, po_number, subline, unit_type } = req.query;
  const optionalFilter = (value) =>
    value === undefined || value === "" || value === "null" ? null : value;
  const orderNumber = optionalFilter(order_number);
  const poNumber = optionalFilter(po_number);
  const sublineName = optionalFilter(subline);
  const unitType = optionalFilter(unit_type);

  try {
    const result = await prisma.$queryRaw`
      SELECT
        TO_CHAR(
          rgs.timestamps,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS "registTime",
        rgs.model,
        rgs.po_number,
        rgs.order_number,
        rgs.subline,
        TO_CHAR(
          rcd.timestamps,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS "scanTime",
        rcd.sn,
        rcd.sn_motor,
        rcd.pcb_idu,
        rcd.pcb_odu,
        rcd.pcb_wm,
        rcd.frame_pcb,
        rcd.sn_accessories,
        rcd.sn_carton
      FROM recordscan AS rcd
      JOIN registscan AS rgs ON rcd.id_regist::uuid = rgs.id AND NOT rgs.is_rework
      WHERE rgs.model = ${model}
        AND (CAST(${orderNumber} AS text) IS NULL OR rgs.order_number = ${orderNumber})
        AND (CAST(${poNumber} AS text) IS NULL OR rgs.po_number = ${poNumber})
        AND (CAST(${sublineName} AS text) IS NULL OR rgs.subline = ${sublineName})
        AND (CAST(${unitType} AS text) IS NULL OR rgs.unit_type = ${unitType})
      ORDER BY rcd.timestamps ASC;
`;

    res.status(200).json({ data: result });
  } catch (error) {
    console.log(`Handling Error export odf po all: ${error.message}`);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/export-odf-po-detail/", async (req, res) => {
  const { order_number, po_number, subline, model } = req.query;

  try {
    const result = await prisma.$queryRaw`
      SELECT
        rgs.timestamps,
        rgs.model,
        rgs.order_number,
        rgs.po_number,
        rgs.subline,
        COUNT(rcd.id)::int AS countsubline
      FROM recordscan AS rcd
      JOIN registscan AS rgs ON rcd.id_regist::uuid = rgs.id AND NOT rgs.is_rework
      WHERE rgs.model = ${model}
        AND (CAST(${order_number} AS text) IS NULL OR rgs.order_number = ${order_number})
        AND (CAST(${po_number} AS text) IS NULL OR rgs.po_number = ${po_number})
        AND (CAST(${subline} AS text) IS NULL OR rgs.subline = ${subline})
      GROUP BY rgs.id, rgs.timestamps, rgs.model, rgs.subline, rgs.po_number, rgs.order_number
    `;

    res.status(200).json({ data: result });
  } catch (error) {
    // console.log(`Handling Error export odf po detail: ${error.message}`);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

module.exports = router;
