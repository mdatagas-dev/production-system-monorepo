const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const router = require("../src/routes/model");

// PNG 1x1 yang valid (tanda tangan + isi benar).
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const withServer = async (run) => {
  const app = express();
  app.use((req, _res, next) => {
    req.user = { roleuser: "admin" };
    next();
  });
  app.use("/model", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
};

test("upload stores the image and returns a relative URL", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/model/upload`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: PNG,
    });

    assert.equal(response.status, 200);
    const body = await response.json();
    assert.match(body.url, /^\/uploads\/models\/[0-9a-f-]{36}\.png$/);

    const stored = path.join(
      __dirname,
      "../uploads/models",
      path.basename(body.url),
    );
    assert.ok(fs.existsSync(stored), "file tersimpan di uploads/models");
    assert.deepEqual(fs.readFileSync(stored), PNG);
    fs.unlinkSync(stored);
  });
});

test("upload rejects a non-image payload behind an image content type", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/model/upload`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: Buffer.from("bukan gambar"),
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /bukan gambar yang valid/);
  });
});

test("upload rejects unsupported content types", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/model/upload`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: PNG,
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /jpg, png, gif, atau webp/);
  });
});
