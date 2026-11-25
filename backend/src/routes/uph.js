const { userRole } = require("../../lib/user-role");
const express = require("express");
const router = express.Router();
const prisma = require("../../lib/prisma");
const redis = require("../config/redis");
const { trimmed } = require("../../lib/input");

const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value ?? "",
  );

const parseUph = (value) => {
  const target = Number(value);
  return Number.isInteger(target) && target > 0 ? target : null;
};

const requireSuperuser = (req, res, next) => {
  if (userRole(req.user) !== "admin") {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
};

const dashboardCacheKey = (line) => `dashboardUphAC:keyword=${line}`;

const invalidateDashboard = async (line) => {
  if (!line) return;
  try {
    await redis.del(dashboardCacheKey(line));
  } catch (error) {
    // Target sudah tersimpan; cache akan habis sendiri dalam 60 detik.
    console.error("Gagal menghapus cache dashboard UPH:", error.message);
  }
};

const includeRelations = {
  line_uph_lineToline: { select: { id: true, line: true } },
  model_uph_modelTomodel: {
    select: { id: true, model: true, unit_type: true },
  },
};

const serializeUph = (item, index) => ({
  id: item.id,
  index,
  model: item.model_uph_modelTomodel && {
    id: item.model_uph_modelTomodel.id,
    name: item.model_uph_modelTomodel.model,
    unitType: item.model_uph_modelTomodel.unit_type,
  },
  line: item.line_uph_lineToline && {
    id: item.line_uph_lineToline.id,
    name: item.line_uph_lineToline.line,
  },
  uph: item.uph,
});

router.get("/", async (req, res) => {
  const keyword = trimmed(req.query.keyword);
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;
  const where = {
    deleted_at: null,
    ...(keyword
      ? {
          OR: [
            {
              model_uph_modelTomodel: {
                is: {
                  OR: [
                    { model: { contains: keyword, mode: "insensitive" } },
                    { unit_type: { contains: keyword, mode: "insensitive" } },
                  ],
                },
              },
            },
            {
              line_uph_lineToline: {
                is: { line: { contains: keyword, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
  };

  try {
    const [total, result] = await Promise.all([
      prisma.uph.count({ where }),
      prisma.uph.findMany({
        where,
        skip,
        take: limit,
        include: includeRelations,
        orderBy: { created_at: "desc" },
      }),
    ]);

    res.status(200).json({
      data: result.map((item, index) => serializeUph(item, skip + index + 1)),
      total,
      currentPages: page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Gagal memuat UPH:", error.message);
    res.status(500).json({ error: "Gagal memuat data UPH" });
  }
});

router.post("/post", requireSuperuser, async (req, res) => {
  const { model, line } = req.body || {};
  const target = parseUph(req.body?.uph);

  if (!isUuid(model) || !isUuid(line)) {
    return res.status(400).json({ error: "model dan line wajib UUID yang valid" });
  }
  if (target === null) {
    return res.status(400).json({ error: "UPH harus bilangan bulat lebih dari 0" });
  }

  try {
    const [masterModel, masterLine] = await Promise.all([
      prisma.model.findUnique({ where: { id: model } }),
      prisma.line.findUnique({ where: { id: line } }),
    ]);

    if (!masterModel || masterModel.deleted_at || !masterLine || masterLine.deleted_at) {
      return res.status(400).json({ error: "model atau line tidak ditemukan" });
    }

    const existing = await prisma.uph.findFirst({ where: { model, line, deleted_at: null } });
    const result = existing
      ? await prisma.uph.update({ where: { id: existing.id }, data: { uph: target } })
      : await prisma.uph.create({ data: { model, line, uph: target } });

    await invalidateDashboard(masterLine.line);
    res.status(200).json({ message: "UPH disimpan", data: result });
  } catch (error) {
    console.error("Gagal menyimpan UPH:", error.message);
    res.status(500).json({ error: "Gagal menyimpan UPH" });
  }
});

router.delete("/delete/:id", requireSuperuser, async (req, res) => {
  if (!isUuid(req.params.id)) {
    return res.status(400).json({ error: "id UPH wajib UUID yang valid" });
  }

  try {
    const existing = await prisma.uph.findUnique({
      where: { id: req.params.id },
      include: { line_uph_lineToline: { select: { line: true } } },
    });

    if (!existing || existing.deleted_at) {
      return res.status(404).json({ error: "Data UPH tidak ditemukan" });
    }

    await prisma.uph.update({ where: { id: existing.id }, data: { deleted_at: new Date() } });
    await invalidateDashboard(existing.line_uph_lineToline?.line);
    res.status(200).json({ message: "UPH dihapus" });
  } catch (error) {
    console.error("Gagal menghapus UPH:", error.message);
    res.status(500).json({ error: "Gagal menghapus UPH" });
  }
});

module.exports = router;
module.exports.parseUph = parseUph;
module.exports.requireSuperuser = requireSuperuser;
