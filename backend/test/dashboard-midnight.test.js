const test = require("node:test");
const assert = require("node:assert/strict");
const prisma = require("../lib/prisma");
const redis = require("../src/config/redis");
const router = require("../src/routes/rdps");
const dashboard = router.stack.find(layer => layer.route?.path === "/dashboard").route.stack[0].handle;

for (const time of ["00:00:00", "01:35:00", "06:59:00"]) {
  test(`night query uses scan timestamps across midnight at ${time}`, async t => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date(`2026-12-30T${time}+07:00`) });
    t.mock.method(redis, "get", async () => null);
    t.mock.method(redis, "set", async () => {});
    const queries = [];
    const originals = { query: prisma.$queryRaw, unsafe: prisma.$queryRawUnsafe };
    t.after(() => { prisma.$queryRaw = originals.query; prisma.$queryRawUnsafe = originals.unsafe; });
    prisma.$queryRaw = async (strings, ...values) => {
      queries.push(strings.reduce((sql, part, index) => sql + part + (values[index] ?? ""), ""));
      return [{ subline: "LINE WM ASSY INPUT" }];
    };
    prisma.$queryRawUnsafe = async sql => {
      queries.push(sql);
      return [
        { model: "WF105N1", unit_type: null, jam: 23, total: 180, suph: 40 },
        { model: "WF105M3", unit_type: null, jam: 0, total: 10, suph: 40 },
        { model: "WF105N1", unit_type: null, jam: 0, total: 25, suph: 40 },
        { model: "WF105N1", unit_type: null, jam: 1, total: 15, suph: 40 },
      ];
    };
    for (const keyword of ["LINE WM ASSY INPUT", undefined]) {
      queries.length = 0;
      let body;
      const res = { status(code) { assert.equal(code, 200); return this; }, json(value) { body = value; } };
      await dashboard({ query: { keyword } }, res);
      for (const sql of queries) {
        assert.doesNotMatch(sql, /rgs\.timestamps/, "registration date must not drop overnight scans");
        assert.match(sql, /rcs\.timestamps\s*>=\s*(?:TIMESTAMP\s*)?'?2026-12-29 16:00:00'?/);
        assert.match(sql, /rcs\.timestamps\s*<\s*(?:TIMESTAMP\s*)?'?2026-12-30 07:00:00'?/);
        assert.match(sql, /rgs\.shift = '2'/);
      }
      assert.match(queries.at(-1), /ORDER BY MIN\(rcs\.timestamps\)/);
      assert.deepEqual(body.data.map(row => row.model), ["WF105N1", "WF105M3"]);
      assert.equal(body.data[0].total, 220);
      assert.equal(body.data[0].uph.find(row => row.time === 24).record, "25");
      assert.equal(body.data[0].uph.find(row => row.time === 1).record, "15");
    }
  });
}
