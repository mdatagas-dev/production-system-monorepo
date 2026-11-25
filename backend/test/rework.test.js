const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const test = require("node:test");

// Run against a migrated disposable DB:
// REWORK_TEST_DATABASE_URL=postgresql://... node --test test/rework.test.js
// Only this test's uniquely named records are removed afterward.
test("production and rework share the scan APIs with separate storage", {
  skip: !process.env.REWORK_TEST_DATABASE_URL,
}, async (t) => {
  process.env.DATABASE_URL = process.env.REWORK_TEST_DATABASE_URL;
  const express = require("express");
  const prisma = require("../lib/prisma");
  const redis = require("../src/config/redis");
  const originalGet = redis.get;
  const originalSet = redis.set;
  redis.get = async () => null;
  redis.set = async () => "OK";
  const userId = randomUUID();
  const modelName = `REWORK-TEST-${randomUUID()}`;
  const registrations = [];
  const hour = Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false,
  }).format(new Date()));
  const base = {
    model: modelName, unit_type: "IDU", order_number: modelName,
    po_number: modelName, subline: "IDU ASSY INPUT", userid: userId,
    shift: hour >= 7 && hour < 16 ? "1" : "2", plan: 3, sn: "UNIT",
  };
  const { serializeWibTimestamps } = require("../lib/datetime");
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => json(serializeWibTimestamps(body));
    next();
  });
  app.use((req, res, next) => {
    req.user = { id: userId, roleuser: "operator" };
    next();
  });
  app.use("/registscan", require("../src/routes/rgscan"));
  app.use("/rdps", require("../src/routes/rdps"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  async function request(path, method = "GET", body, headers = {}) {
    const response = await fetch(url + path, {
      method, headers: { "Content-Type": "application/json", ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }
  async function create(extra = {}) {
    const result = await request("/registscan/post", "POST", { ...base, ...extra });
    assert.equal(result.status, 201, JSON.stringify(result.body));
    registrations.push(result.body.result.id);
    return result.body.result;
  }
  const scan = (registration, fields) => request("/rdps/post", "POST", {
    id_regist: registration.id, ...fields,
  });
  let master;
  let line;
  let normal;
  let rework;
  try {
    master = await prisma.model.create({ data: { model: modelName, unit_type: "IDU" } });
    await prisma.bomlist.create({ data: {
      model: modelName, order_number: modelName, po_number: modelName,
    } });
    line = await prisma.line.create({ data: { line: base.subline } });
    await prisma.uph.create({ data: { model: master.id, line: line.id, uph: 10 } });

    await t.test("defaults to production and rejects invalid mode", async () => {
      normal = await create();
      assert.equal(normal.is_rework, false);
      for (const invalid of ["true", "false", 1, null]) {
        assert.equal((await request("/registscan/post", "POST", {
          ...base, is_rework: invalid,
        })).status, 400);
      }
      rework = await create({ is_rework: true, subline: "IDU PACKING OUTPUT" });
      assert.equal(rework.is_rework, true);
      for (const registration of [normal, rework]) {
        assert.equal((await request(`/registscan/edit/${registration.id}`, "PUT", {
          ...base, is_rework: !registration.is_rework,
        })).status, 409);
        assert.equal((await request(`/registscan/edit/${registration.id}`, "PUT", {
          ...base, subline: registration.subline, is_rework: registration.is_rework,
        })).status, 200);
      }
    });

    await t.test("normal scans retain duplicate rules and ignore client mode", async () => {
      assert.equal((await scan(normal, { sn: "UNIT1", pcb_idu: "PCB1", is_rework: true })).status, 201);
      assert.equal((await scan(normal, { sn: "UNIT1" })).status, 400);
      assert.equal(await prisma.recordscan.count({ where: { id_regist: normal.id } }), 1);
      assert.equal(await prisma.rework_data.count({ where: { id_regist: normal.id } }), 0);
    });

    await t.test("rework accepts production repeats and units with no earlier stages", async () => {
      const repeat = await scan(rework, { sn: " unit1 ", pcb_idu: " pcb1 " });
      assert.equal(repeat.status, 201, JSON.stringify(repeat.body));
      assert.equal(repeat.body.data.sn, "UNIT1");
      assert.match(repeat.body.data.timestamps, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
      assert.equal(repeat.body.unit.pcb_idu, "PCB1");
      const timestamp = await prisma.$queryRaw`SELECT
        abs(extract(epoch FROM (timestamps - timezone('Asia/Jakarta', CURRENT_TIMESTAMP)))) < 10 AS correct
        FROM rework_data WHERE id = ${repeat.body.data.id}::uuid`;
      assert.equal(timestamp[0].correct, true);
      const fresh = await scan(rework, { sn: "UNIT2" });
      assert.equal(fresh.status, 201);
      assert.equal(fresh.body.unit.pcb_idu, "");
      assert.equal((await scan(rework, { sn: "unit1" })).status, 400);
      assert.equal((await scan(rework, { sn: "UNIT3", pcb_idu: "pcb1" })).status, 400);
      assert.equal((await scan(rework, { sn: "BAD!" })).status, 400);
      assert.equal((await scan(rework, { sn: "ZZZZ" })).status, 400);
      assert.equal((await scan(rework, { sn: "" })).status, 400);
      const other = await create({ is_rework: true });
      assert.equal((await scan(other, { sn: "UNIT1", pcb_idu: "PCB1" })).status, 201);
      await assert.rejects(prisma.rework_data.create({ data: {
        id_regist: rework.id, sn: "UNIT1",
      } }), (error) => error.code === "P2002");
    });

    await t.test("concurrent duplicate serials and components are blocked", async () => {
      const concurrent = await create({ is_rework: true });
      const results = await Promise.all([
        scan(concurrent, { sn: "UNIT10" }), scan(concurrent, { sn: " unit10 " }),
      ]);
      assert.deepEqual(results.map((result) => result.status).sort(), [201, 400]);
      const components = await Promise.all([
        scan(concurrent, { sn: "UNIT11", sn_motor: "MOTOR1" }),
        scan(concurrent, { sn: "UNIT12", sn_motor: " motor1 " }),
      ]);
      assert.deepEqual(components.map((result) => result.status).sort(), [201, 400]);
    });

    await t.test("scan summary, search, history export and registration totals use rework", async () => {
      const summary = await request("/rdps/scan", "GET", undefined, { idregist: rework.id });
      assert.equal(summary.status, 200);
      assert.equal(summary.body.total, 2);
      assert.equal(summary.body.validation.is_rework, true);
      const history = await request("/rdps/history", "GET", undefined, { idregist: rework.id });
      assert.equal(history.body.total, 2);
      assert.equal(history.body.data.length, 2); // unpaginated history export
      const search = await request("/rdps/history?keyword=unit1&limit=1", "GET", undefined, { idregist: rework.id });
      assert.equal(search.body.total, 1);
      const list = await request(`/registscan?keyword=${rework.id}`);
      assert.equal(list.body.data[0].total, 2);
      const unfinished = await request("/registscan/checkregist", "GET", undefined, { iduser: userId });
      assert.equal(unfinished.body.data.find((row) => row.id === rework.id).total, 2);
      await prisma.registscan.update({ where: { id: rework.id }, data: { plan: 2 } });
      const completed = await request("/registscan/checkregist", "GET", undefined, { iduser: userId });
      assert.equal(completed.body.data.some((row) => row.id === rework.id), false);
    });

    await t.test("history edits and deletes target persisted rework records", async () => {
      const rows = await prisma.rework_data.findMany({ where: { id_regist: rework.id }, orderBy: { sn: "asc" } });
      const id = rows[1].id;
      assert.equal((await request(`/rdps/edit/${id}`, "PUT", { sn: " unit1 " })).status, 400);
      assert.equal((await request(`/rdps/edit/${id}`, "PUT", { sn: "UNIT9", pcb_idu: " pcb1 " })).status, 400);
      assert.equal((await request(`/rdps/edit/${id}`, "PUT", { sn: "BAD!" })).status, 400);
      const edited = await request(`/rdps/edit/${id}`, "PUT", {
        sn: " unit9 ", sn_motor: " motor9 ", id_regist: normal.id, is_rework: false,
      });
      assert.equal(edited.status, 200, JSON.stringify(edited.body));
      assert.equal(edited.body.data.sn, "UNIT9");
      assert.equal(edited.body.data.id_regist, rework.id);
      assert.equal((await request(`/rdps/delete/${id}`, "DELETE")).status, 200);
      assert.equal(await prisma.rework_data.count({ where: { id } }), 0);
      assert.equal(await prisma.recordscan.count({ where: { id_regist: normal.id } }), 1);
    });

    await t.test("production totals, exports and dashboard exclude rework", async () => {
      const totals = await request(`/rdps/total-po-scan?keyword=${modelName}`);
      assert.equal(totals.body.total, 1);
      assert.equal(totals.body.data[0].countsubline, 1);
      const exported = await request(`/rdps/export-scan-history?model=${modelName}`);
      assert.equal(exported.body.data.length, 1);
      const detail = await request(`/rdps/export-odf-po-detail/?model=${modelName}`);
      assert.equal(detail.body.data.length, 1);
      assert.equal(detail.body.data[0].countsubline, 1);
      const dashboard = await request("/rdps/dashboard");
      assert.equal(dashboard.status, 200);
      assert.equal(dashboard.body.data.find((row) => row.model === `${modelName} (IDU)`).total, 1);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await prisma.rework_data.deleteMany({ where: { id_regist: { in: registrations } } });
    await prisma.recordscan.deleteMany({ where: { id_regist: { in: registrations } } });
    await prisma.registscan.deleteMany({ where: { id: { in: registrations } } });
    await prisma.bomlist.deleteMany({ where: { model: modelName } });
    if (master) {
      await prisma.uph.deleteMany({ where: { model: master.id } });
      await prisma.model.delete({ where: { id: master.id } });
    }
    if (line) await prisma.line.delete({ where: { id: line.id } });
    redis.get = originalGet;
    redis.set = originalSet;
    await prisma.$disconnect();
  }
});
