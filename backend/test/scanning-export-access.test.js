const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const prisma = require("../lib/prisma");

test("QC can list and export scans but cannot mutate registrations or scans", async () => {
  const originalQuery = prisma.$queryRawUnsafe;
  const originalExport = prisma.$queryRaw;
  const queries = [];
  prisma.$queryRawUnsafe = async (sql, ...params) => {
    queries.push({ sql, params });
    return sql.includes("COUNT(id)") ? [{ count: 1 }] : [{ id: "registration", model: "TAC", timestamp_wib: "2026-11-24 08:00:00" }];
  };
  prisma.$queryRaw = async () => [{ sn: "SN001" }];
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
      queries.length = 0;
      const response = await fetch(`${base}/registscan?keyword=TAC&unit_type=IDU`, { headers });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).data.length, 1);
      for (const query of queries) {
        assert.ok(!query.params.includes("qc-user"), "QC must see registrations from other users");
        assert.ok(query.params.includes("IDU"), "filters must be preserved");
      }
      for (const [method, path] of [
        ["POST", "/registscan/post"], ["PUT", "/registscan/edit/test"], ["DELETE", "/registscan/delete/test"],
        ["POST", "/rdps/post"], ["POST", "/rdps/weight-check"], ["PUT", "/rdps/edit/test"], ["DELETE", "/rdps/delete/test"],
      ]) {
        assert.equal((await fetch(base + path, { method, headers: { ...headers, "Content-Type": "application/json" }, body: "{}" })).status, 403, `${method} ${path}`);
      }
      const exported = await fetch(`${base}/rdps/export-scan-history?model=TAC`, { headers });
      assert.equal(exported.status, 200);
      assert.deepEqual((await exported.json()).data, [{ sn: "SN001" }]);
    }
    queries.length = 0;
    await fetch(`${base}/registscan`, { headers: { "x-role": "ppc" } });
    assert.ok(queries.every(query => query.params.includes("qc-user")), "PPC retains its existing ownership scope");
  } finally {
    prisma.$queryRawUnsafe = originalQuery;
    prisma.$queryRaw = originalExport;
    await new Promise(resolve => server.close(resolve));
  }
});
