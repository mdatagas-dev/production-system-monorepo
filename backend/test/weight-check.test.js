const assert = require("node:assert/strict");
const test = require("node:test");
const { getWeightSpec, modelWeightSettings, evaluateWeight, canWeigh } = require("../lib/weight-check");

test("model settings validate limits and preserve omitted fields", () => {
  assert.deepEqual(modelWeightSettings({}), { weight_min_kg: null, weight_max_kg: null });
  const settings = { weight_min_kg: 0.1, weight_max_kg: 0.3 };
  assert.deepEqual(modelWeightSettings({ use_scale: "true", weight_min_kg: "0.1000", weight_max_kg: "0.3000" }), settings);
  assert.deepEqual(modelWeightSettings({}, settings), settings);
  assert.deepEqual(modelWeightSettings({ use_scale: "false" }, settings), settings);
  assert.equal(modelWeightSettings({ weight_min_kg: null }, { ...settings, use_scale: false }).weight_min_kg, null);
  for (const body of [
    { ...settings, weight_min_kg: 0.4 },
    ...[-1, 15.0001, 0.10001, Infinity, NaN, "bad", " ", true, {}].map((weight_min_kg) => ({ weight_min_kg })),
  ]) assert.throws(() => modelWeightSettings(body), { status: 400 });
});

test("specifications come from any model/unit master; missing or duplicate rows fail closed", async () => {
  let rows = [];
  let query;
  const db = { model: { findMany: async (input) => { query = input; return rows; } } };
  for (const unit_type of ["IDU", "ODU", "PORTABLE", null]) {
    const registration = { model: " Arbitrary-Model ", unit_type, use_scale: true };
    await assert.rejects(getWeightSpec(db, registration), { status: 409 });
    assert.deepEqual(query, { where: { deleted_at: null, model: { equals: "Arbitrary-Model", mode: "insensitive" }, unit_type }, take: 2 });
    rows = [{ id: "master", use_scale: false }];
    await assert.rejects(getWeightSpec(db, registration), { status: 400 });
    rows = [{ id: "master", use_scale: false, weight_min_kg: "0.1000", weight_max_kg: "0.3000" }];
    assert.equal(await getWeightSpec(db, { ...registration, use_scale: false }), null);
    await assert.rejects(getWeightSpec(db, { ...registration, use_scale: "false" }), { status: 400 });
    assert.deepEqual(await getWeightSpec(db, registration), { revision: "master:0.1:0.3", min: 0.1, max: 0.3, unit: "kg", freshness_ms: 2000 });
    rows.push({ ...rows[0], id: "duplicate" });
    await assert.rejects(getWeightSpec(db, registration), { status: 409 });
    rows = [];
  }
});

test("three fresh ST or US samples pass at inclusive boundaries", () => {
    const registration = { model: "ANY", unit_type: null, userid: "operator" };
    const spec = { min: 0.1, max: 0.3, freshness_ms: 2000 };
    const previous = [1400, 1200].map(age_ms => ({ raw: "US,NT,+ 0.2000kg", age_ms }));
    assert.equal(evaluateWeight({ raw: "US,NT,+ 0.1500kg", age_ms: 1000, previous }, spec).value, 0.15);
    for (const age_ms of [1201, 2000]) {
      assert.throws(() => evaluateWeight({ raw: "ST,NT,+ 0.1500kg", age_ms: 1000,
        previous: [{ ...previous[0], age_ms }, previous[1]] }, spec));
    }
    for (const [weight, verdict] of [["0.0995", "FAIL"], ["0.1000", "PASS"], ["0.3000", "PASS"], ["0.3005", "FAIL"]]) {
      assert.equal(evaluateWeight({ raw: `ST,NT,+ ${weight}kg`, age_ms: 1000, previous }, spec).verdict, verdict);
    }
    assert.equal(evaluateWeight({ raw: "ST,NT,- 0.0015kg", age_ms: 0 }, spec).verdict, "FAIL");
    for (const input of [null, { raw: "US,NT,+ 0.2000kg", age_ms: 0 }, { raw: "ST,NT,+ 0.2000kg", age_ms: 2001 }, { raw: "ST,NT,+ 0.2001kg", age_ms: 0 }, { raw: "ST,NT,+ 0.2000kg", age_ms: -1 }]) {
      assert.throws(() => evaluateWeight(input, spec));
    }
    assert.throws(() => canWeigh({ id: "other" }, registration));
    canWeigh({ id: "operator" }, registration);
});

test("model-master HTTP flow saves failures, consumes one PASS and rejects bypasses", {
  skip: !process.env.WEIGHT_TEST_DATABASE_URL,
}, async () => {
  process.env.DATABASE_URL = process.env.WEIGHT_TEST_DATABASE_URL;
  const { randomUUID } = require("node:crypto");
  const express = require("express");
  const prisma = require("../lib/prisma");
  const operator = randomUUID();
  let registration, master, server;
  try {
    const app = express();
    app.use(express.json());
    app.use((req, res, next) => { req.user = { id: operator }; next(); });
    app.use("/rdps", require("../src/routes/rdps"));
    app.use("/model", require("../src/routes/model"));
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const request = async (path, body, method = "POST", prefix = "rdps") => {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/${prefix}/${path}`, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    };
    const modelData = { model: `WEIGHT-TEST-${randomUUID()}`, unit_type: "IDU", product: "AC" };
    const created = await request("post", modelData, "POST", "model");
    assert.equal(created.status, 200, JSON.stringify(created.body));
    master = created.body.data;
    assert.equal(master.use_scale, undefined);
    const enabled = await request(`edit/${master.id}`, {
      ...modelData, use_scale: "true", weight_min_kg: "0.1000", weight_max_kg: "0.3000",
    }, "PUT", "model");
    assert.equal(enabled.status, 201, JSON.stringify(enabled.body));
    assert.equal(enabled.body.use_scale, undefined);
    const preserved = await request(`edit/${master.id}`, modelData, "PUT", "model");
    assert.equal(preserved.body.use_scale, undefined);
    assert.equal(Number(preserved.body.weight_min_kg), 0.1);
    assert.equal((await request("post", { ...modelData, use_scale: false }, "POST", "model")).status, 400);
    registration = await prisma.registscan.create({ data: {
      model: master.model, unit_type: master.unit_type, userid: operator, use_scale: true,
      subline: `WEIGHT-TEST-${randomUUID()}`, order_number: "WEIGHT-TEST", sn: "UNIT0",
    } });
    const raw = "ST,NT,+ 0.2000kg";
    const measurement = { raw, age_ms: 0, previous: [400, 200].map(age_ms => ({ raw, age_ms })) };
    const failed = await request("weight-check", { id_regist: registration.id, request_id: randomUUID(), measurement: { raw: "ST,NT,+ 0.3005kg", age_ms: 0 } });
    assert.equal(failed.body.data.verdict, "FAIL");
    assert.equal(failed.body.data.sn, null);
    const scan = { id_regist: registration.id, sn: "UNIT1", measurement };
    assert.equal((await request("post", scan)).status, 400);
    assert.equal((await request("post", { ...scan, weight_check_id: failed.body.data.id })).status, 400);
    const payload = { id_regist: registration.id, request_id: randomUUID(), measurement };
    const pass = await request("weight-check", payload);
    assert.equal(pass.body.data.verdict, "PASS");
    assert.equal((await request("weight-check", payload)).body.data.id, pass.body.data.id);
    assert.equal((await request("weight-check", { ...payload, measurement: { raw: "ST,NT,+ 0.2500kg", age_ms: 0 } })).status, 409);
    assert.equal((await request("post", { ...scan, weight_check_id: pass.body.data.id, measurement: { raw: "ST,NT,+ 0.2500kg", age_ms: 0 } })).status, 400);
    assert.equal((await request("post", { ...scan, weight_check_id: pass.body.data.id, measurement: { raw, age_ms: 2001 } })).status, 400);
    assert.equal((await request("post", { ...scan, weight_check_id: pass.body.data.id, measurement: { raw: "US,NT,+ 0.2000kg", age_ms: 0 } })).status, 400);
    const expired = await request("weight-check", { ...payload, request_id: randomUUID() });
    await prisma.weight_check.update({ where: { id: expired.body.data.id }, data: { created_at: new Date(Date.now() - 61000) } });
    assert.equal((await request("post", { ...scan, weight_check_id: expired.body.data.id })).status, 400);
    const saved = await request("post", { ...scan, weight_check_id: pass.body.data.id });
    assert.equal(saved.status, 201, JSON.stringify(saved.body));
    const retry = await request("post", { ...scan, weight_check_id: pass.body.data.id });
    assert.equal(retry.body.data.id, saved.body.data.id);
    assert.equal((await request("post", { ...scan, sn: "UNIT2", weight_check_id: pass.body.data.id })).status, 409);
    const scanId = saved.body.data.id;
    assert.equal((await request(`edit/${scanId}`, scan, "PUT")).status, 409);
    assert.equal((await request(`delete/${scanId}`, scan, "DELETE")).status, 200);
    assert.equal(await prisma.recordscan.count({ where: { id_regist: registration.id } }), 0);
    assert.equal((await prisma.weight_check.findUnique({ where: { scan_id: scanId } })).id, pass.body.data.id);
    assert.equal((await request("post", { ...scan, weight_check_id: pass.body.data.id })).status, 409);
    const changed = await request("weight-check", { ...payload, request_id: randomUUID() });
    await prisma.model.update({ where: { id: master.id }, data: { weight_max_kg: 0.25 } });
    assert.equal((await request("post", { ...scan, sn: "UNIT2", weight_check_id: changed.body.data.id })).status, 400);
    const toggle = use_scale => request("scale-mode", { id_regist: registration.id, use_scale }, "PUT");
    assert.equal((await toggle("false")).status, 400);
    const off = await toggle(false);
    assert.equal(off.status, 200);
    assert.deepEqual(off.body, { use_scale: false, weight_spec: null });
    assert.equal((await prisma.registscan.findUnique({ where: { id: registration.id } })).use_scale, false);
    assert.equal((await request("weight-check", { ...payload, request_id: randomUUID() })).status, 409);
    assert.equal((await request("post", { ...scan, sn: "UNIT2", weight_check_id: changed.body.data.id })).status, 409);
    assert.equal((await request("post", { id_regist: registration.id, sn: "UNIT2" })).status, 201);
    const on = await toggle(true);
    assert.equal(on.body.use_scale, true);
    assert.equal(on.body.weight_spec.max, 0.25);
    const optional = await request("post", { id_regist: registration.id, sn: "UNIT3" });
    assert.equal(optional.status, 201);
    assert.equal(await prisma.weight_check.findUnique({ where: { scan_id: optional.body.data.id } }), null);
    await prisma.registscan.update({ where: { id: registration.id }, data: { sn: null, sn_motor: "M000" } });
    const motorCheck = await request("weight-check", { ...payload, request_id: randomUUID() });
    const motorScan = { id_regist: registration.id, sn_motor: "M001", measurement, weight_check_id: motorCheck.body.data.id };
    const motorSaved = await request("post", motorScan);
    assert.equal(motorSaved.status, 201, JSON.stringify(motorSaved.body));
    assert.equal(motorSaved.body.data.sn, null);
    assert.equal((await request("post", motorScan)).body.data.id, motorSaved.body.data.id);
    assert.equal((await request("post", { ...motorScan, sn_motor: "M002" })).status, 409);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (registration) {
      await prisma.weight_check.deleteMany({ where: { id_regist: registration.id } });
      await prisma.recordscan.deleteMany({ where: { id_regist: registration.id } });
      await prisma.registscan.delete({ where: { id: registration.id } });
    }
    if (master) await prisma.model.delete({ where: { id: master.id } });
    await prisma.$disconnect();
  }
});
