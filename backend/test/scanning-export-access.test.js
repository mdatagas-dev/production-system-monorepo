const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const prisma = require("../lib/prisma");

test("QC can only list rework and export rework history without mutating it", async () => {
  const originals = { query: prisma.$queryRawUnsafe, find: prisma.registscan.findFirst, count: prisma.rework_data.count, list: prisma.rework_data.findMany };
  const queries = [];
  let registration = { id: '11111111-1111-4111-8111-111111111111', is_rework: true };
  let historyReads = 0;
  prisma.$queryRawUnsafe = async (sql, ...params) => {
    queries.push({ sql, params });
    return sql.includes("COUNT(id)") ? [{ count: 1 }] : [{ id: registration.id, model: "TAC", is_rework: true, timestamp_wib: "2026-11-24 08:00:00" }];
  };
  prisma.registscan.findFirst = async () => registration;
  prisma.rework_data.count = async () => 1;
  prisma.rework_data.findMany = async () => { historyReads++; return [{ sn: "REWORK001" }]; };
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: "qc-user", roleuser: req.get("x-role") || "QC", depart: req.get("x-department") };
    next();
  });
  app.use("/registscan", require("../src/routes/rgscan"));
  app.use("/rdps", require("../src/routes/rdps"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const headers of [{}, { "x-role": "user", "x-department": "QC" }]) {
      for (const filter of ['', '&is_rework=false', '&is_rework=true']) {
        queries.length = 0;
        const response = await fetch(`${base}/registscan?keyword=TAC&unit_type=IDU${filter}`, { headers });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).data.length, 1);
        for (const query of queries) {
          assert.ok(!query.params.includes("qc-user"), "QC sees other users' rework");
          assert.ok(query.params.includes("IDU"), "filters are preserved");
          assert.match(query.sql, /AND rgs\.is_rework = TRUE/);
        }
      }
      for (const [method, path] of [
        ["POST", "/registscan/post"], ["PUT", "/registscan/edit/test"], ["DELETE", "/registscan/delete/test"],
        ["GET", "/registscan/checkregist"],
        ["POST", "/rdps/post"], ["POST", "/rdps/weight-check"], ["PUT", "/rdps/edit/test"], ["DELETE", "/rdps/delete/test"],
        ["GET", "/rdps/scan"], ["GET", "/rdps/dashboard"], ["GET", "/rdps/total-po-scan"],
        ["GET", "/rdps/export-scan-history?model=TAC"], ["GET", "/rdps/export-odf-po-detail/"],
      ]) {
        const options = { method, headers: { ...headers, "Content-Type": "application/json" } };
        if (method !== 'GET') options.body = '{}';
        assert.equal((await fetch(base + path, options)).status, 403, `${method} ${path}`);
      }
      registration.is_rework = false;
      const readsBefore = historyReads;
      assert.equal((await fetch(`${base}/rdps/history`, { headers: { ...headers, idregist: registration.id } })).status, 403);
      assert.equal(historyReads, readsBefore, 'production cannot reach rework history reads');
      registration.is_rework = true;
      const exported = await fetch(`${base}/rdps/history`, { headers: { ...headers, idregist: registration.id } });
      assert.equal(exported.status, 200);
      assert.deepEqual((await exported.json()).data, [{ sn: "REWORK001" }]);
    }
    queries.length = 0;
    await fetch(`${base}/registscan`, { headers: { "x-role": "ppc" } });
    assert.ok(queries.every(query => query.params.includes("qc-user")), "PPC retains ownership scope");
    assert.ok(queries.every(query => !query.sql.includes('AND rgs.is_rework = TRUE')));
    queries.length = 0;
    await fetch(`${base}/registscan`, { headers: { "x-role": "superuser", "x-department": "QC" } });
    assert.ok(queries.every(query => query.sql.includes('AND rgs.is_rework = TRUE')), 'QC data remains rework-only for superusers in that department');
  } finally {
    prisma.$queryRawUnsafe = originals.query;
    prisma.registscan.findFirst = originals.find;
    prisma.rework_data.count = originals.count;
    prisma.rework_data.findMany = originals.list;
    await new Promise(resolve => server.close(resolve));
  }
});
