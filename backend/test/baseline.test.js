const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const test = require("node:test");
const { createApp, getAllowedOrigins } = require("../src/index");
const { authExceptPublicGet } = require("../middlewares/auth");
const uphRoutes = require("../src/routes/uph");

let server;
let baseUrl;

test.before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

test("route fixes use the current Prisma schema and SQL shape", () => {
  const modelRoute = fs.readFileSync(path.join(__dirname, "../src/routes/model.js"), "utf8");
  const bomRoute = fs.readFileSync(path.join(__dirname, "../src/routes/bomlist.js"), "utf8");
  const registRoute = fs.readFileSync(path.join(__dirname, "../src/routes/rgscan.js"), "utf8");
  const exportRoute = fs.readFileSync(path.join(__dirname, "../src/routes/rdps.js"), "utf8");
  const schema = fs.readFileSync(path.join(__dirname, "../prisma/schema.prisma"), "utf8");

  assert.doesNotMatch(modelRoute, /\binch\b/);
  assert.match(bomRoute, /po_number: poNumber/);
  assert.match(registRoute, /po_number: poNumber/);
  assert.match(
    registRoute,
    /TO_CHAR\(rgs\.timestamps,\s*'YYYY-MM-DD HH24:MI:SS'\)\s+AS timestamp_wib/,
  );
  assert.match(registRoute, /timestamps: timestamp_wib/);
  assert.match(exportRoute, /po_number: registPoNumber/);
  assert.match(registRoute, /registscan\.update\(\{\s*where: \{ id, deleted_at: null \}/);
  assert.match(registRoute, /rgs\.is_rework = \$\$/);
  assert.match(registRoute, /rgs\.unit_type = \$\$/);
  assert.doesNotMatch(registRoute, /timestamps: new Date\(\)/);
  assert.match(exportRoute, /rgs\.subline = \$\{subline\}\)\s*GROUP BY/);
  assert.match(exportRoute, /rgs\.unit_type = \$\{unitType\}/);
  assert.match(exportRoute, /ORDER BY rcd\.timestamps ASC/);
  assert.doesNotMatch(exportRoute, /timestamps: new Date\(\)/);
  assert.match(exportRoute, /YYYY-MM-DD HH24:MI:SS/);
  assert.doesNotMatch(exportRoute, /\|\| '\+07'/);
  assert.match(
    exportRoute,
    /pcb_wm: \(searchField\.pcb_wm \|\| \"\"\)\.toUpperCase\(\)/,
  );
  assert.match(
    exportRoute,
    /frame_pcb: \(searchField\.frame_pcb \|\| \"\"\)\.toUpperCase\(\)/,
  );
  assert.doesNotMatch(exportRoute, /wm_binding/);
  assert.match(schema, /@db\.Timestamp\(0\)/);
  assert.match(schema, /created_at\s+DateTime\?\s+@default\(now\(\)\)\s+@db\.Timestamptz\(3\)/);
  assert.match(schema, /po_number\s+String\?\s+@db\.VarChar\(255\)/);
});

test("CORS_ORIGINS parses comma-separated explicit origins", () => {
  const original = process.env.CORS_ORIGINS;
  process.env.CORS_ORIGINS = " http://localhost:3000, https://scan.example.com ,,";
  assert.deepEqual(getAllowedOrigins(), [
    "http://localhost:3000",
    "https://scan.example.com",
  ]);
  if (original === undefined) delete process.env.CORS_ORIGINS;
  else process.env.CORS_ORIGINS = original;
});

test("login requires username and password", async () => {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "Username dan password wajib diisi",
  });
});

test("CORS allows only configured browser origins", async () => {
  const corsServer = createApp(["https://scan.example.com"]).listen(0);
  await new Promise((resolve) => corsServer.once("listening", resolve));
  const corsUrl = `http://127.0.0.1:${corsServer.address().port}`;

  try {
    const allowed = await fetch(`${corsUrl}/auth/login`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://scan.example.com",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(allowed.headers.get("access-control-allow-origin"), "https://scan.example.com");
    assert.match(allowed.headers.get("access-control-allow-methods"), /PATCH/);

    const denied = await fetch(`${corsUrl}/auth/login`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://untrusted.example.com",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  } finally {
    await new Promise((resolve, reject) =>
      corsServer.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("health and readiness probes are public and report dependencies", async () => {
  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, "ok");

  // Redis belum tersambung di proses test, jadi 503 memang jawaban yang benar;
  // yang penting bentuknya tetap JSON dan menyebut dependency mana yang mati.
  const ready = await fetch(`${baseUrl}/ready`);
  assert.ok([200, 503].includes(ready.status), `unexpected status ${ready.status}`);
  const body = await ready.json();
  assert.ok(body.checks.postgres, "checks.postgres missing");
  assert.ok(body.checks.redis, "checks.redis missing");
});

test("unknown routes answer JSON, not the Express HTML page", async () => {
  const response = await fetch(`${baseUrl}/tidak-ada-endpoint`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Not Found" });
});

test("malformed JSON body is rejected with JSON", async () => {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{bukan json",
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "Body bukan JSON yang valid",
  });
});

test("protected route groups reject requests without a session", async () => {
  for (const path of [
    "/users",
    "/bomlist",
    "/line/post",
    "/model",
    "/uph",
    "/pin",
    "/meta/categories",
    "/rdps/scan",
    "/rdps/export-scan-history",
    "/registscan",
  ]) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 401, path);
    assert.deepEqual(await response.json(), {
      message: "Unauthorized - No session",
    });
  }
});

test("TV display reads bypass auth, while other display routes stay protected", async () => {
  const guard = authExceptPublicGet("/dashboard");
  let continued = false;
  await guard({ method: "GET", path: "/dashboard" }, {}, () => { continued = true; });
  assert.equal(continued, true);

  let status;
  await guard(
    { method: "POST", path: "/dashboard", headers: {} },
    { status: (code) => { status = code; return { json: () => {} }; } },
    () => assert.fail("write request should not bypass auth"),
  );
  assert.equal(status, 401);
});

test("UPH writes require a superuser and validate positive integers", async () => {
  const createUphServer = (roleuser) => {
    const app = express();
    app.use(express.json());
    app.use((req, res, next) => {
      req.user = { roleuser };
      next();
    });
    app.use("/uph", uphRoutes);
    return app.listen(0);
  };

  const nonSuperuserServer = createUphServer("operator");
  await new Promise((resolve) => nonSuperuserServer.once("listening", resolve));
  const nonSuperuserUrl = `http://127.0.0.1:${nonSuperuserServer.address().port}`;

  try {
    const denied = await fetch(`${nonSuperuserUrl}/uph/post`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(denied.status, 403);
  } finally {
    await new Promise((resolve, reject) =>
      nonSuperuserServer.close((error) => (error ? reject(error) : resolve())),
    );
  }

  const superuserServer = createUphServer("superuser");
  await new Promise((resolve) => superuserServer.once("listening", resolve));
  const superuserUrl = `http://127.0.0.1:${superuserServer.address().port}`;

  try {
    const invalidTarget = await fetch(`${superuserUrl}/uph/post`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "00000000-0000-0000-0000-000000000000",
        line: "00000000-0000-0000-0000-000000000000",
        uph: 0,
      }),
    });
    assert.equal(invalidTarget.status, 400);
    assert.equal(uphRoutes.parseUph(1), 1);
    assert.equal(uphRoutes.parseUph("1.5"), null);
  } finally {
    await new Promise((resolve, reject) =>
      superuserServer.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
