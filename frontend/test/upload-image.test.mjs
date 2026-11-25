import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

// urlEndPoint membaca env saat modul dimuat, jadi set dulu baru import.
process.env.NODE_ENV = "development";
process.env.NEXT_PUBLIC_API_BASE_URL_DEV = "http://api.test";

const { default: uploadImage } = await import("../src/lib/uploadImage.js");
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("uploadImage", () => {
  it("posts the file with its own content type and returns the url", async () => {
    const calls = [];
    globalThis.fetch = async (url, option) => {
      calls.push({ url, option });
      return { status: 200, json: async () => ({ url: "/uploads/models/x.png" }) };
    };

    const url = await uploadImage({ type: "image/png", size: 3 });

    assert.equal(url, "/uploads/models/x.png");
    assert.equal(calls[0].url, "http://api.test/model/upload");
    assert.equal(calls[0].option.method, "POST");
    // sesi ikut terkirim lewat cookie, bukan header Authorization
    assert.equal(calls[0].option.credentials, "include");
    // fetchWithAuth memaksa JSON kecuali caller menentukan Content-Type sendiri
    assert.equal(calls[0].option.headers["Content-Type"], "image/png");
  });

  it("throws the backend error message", async () => {
    globalThis.fetch = async () => ({
      status: 400,
      json: async () => ({ error: "Foto harus berupa jpg, png, gif, atau webp" }),
    });

    await assert.rejects(
      () => uploadImage({ type: "image/png" }),
      /jpg, png, gif, atau webp/,
    );
  });

  it("throws when the response carries no url", async () => {
    globalThis.fetch = async () => ({ status: 200, json: async () => ({}) });

    await assert.rejects(
      () => uploadImage({ type: "image/png" }),
      /tidak valid/,
    );
  });
});
