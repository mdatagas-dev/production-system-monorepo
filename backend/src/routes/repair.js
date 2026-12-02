const { accountRole, userDepartment } = require("../../lib/user-role");
const express = require('express');
const prisma = require('../../lib/prisma');

const router = express.Router();
const fields = ['country', 'orgcode', 'batch', 'po_number', 'model', 'barcode', 'defectcode', 'itemcode', 'boardcode', 'defectreason', 'changeflag'];

router.use((req, res, next) => {
  if (accountRole(req.user) !== "superuser" || userDepartment(req.user).toLowerCase() !== "qc") {
    return res.status(403).json({ error: 'Akses hanya untuk superuser departemen QC' });
  }
  next();
});

router.get('/', async (req, res, next) => {
  try {
    const model = typeof req.query.model === 'string' ? req.query.model : null;
    const data = model
      ? await prisma.$queryRaw`SELECT * FROM repair WHERE model = ${model} ORDER BY created_at DESC NULLS LAST, id DESC`
      : await prisma.$queryRaw`SELECT * FROM repair ORDER BY created_at DESC NULLS LAST, id DESC LIMIT 500`;
    res.json({ data });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const values = {};
    for (const field of fields) {
      const value = req.body[field];
      if (value != null && (typeof value !== 'string' || value.length > 255)) return res.status(400).json({ error: `${field} tidak valid` });
      values[field] = value?.trim() || null;
    }
    const requiredFields = ['model', 'batch', 'barcode', 'itemcode', 'defectcode', 'defectreason'];
    const missing = requiredFields.filter((field) => !values[field]);
    if (missing.length) return res.status(400).json({ error: `Field wajib diisi: ${missing.join(', ')}` });
    const date = req.body.collectdate;
    if (date && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) return res.status(400).json({ error: 'Tanggal tidak valid' });
    const rows = await prisma.$queryRaw`INSERT INTO repair (country, orgcode, batch, collectdate, created_at, updated_at, po_number, model, barcode, defectcode, itemcode, boardcode, defectreason, changeflag) VALUES (${values.country}, ${values.orgcode}, ${values.batch}, ${date || null}::date, NOW(), NOW(), ${values.po_number}, ${values.model}, ${values.barcode}, ${values.defectcode}, ${values.itemcode}, ${values.boardcode}, ${values.defectreason}, ${values.changeflag}) RETURNING *`;
    res.status(201).json({ data: rows[0] });
  } catch (error) { next(error); }
});
module.exports = router;
