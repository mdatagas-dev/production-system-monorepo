import assert from "node:assert/strict";
import { describe, it } from "node:test";

// urlEndPoint membaca env saat modul dimuat, jadi set dulu baru import.
process.env.NODE_ENV = "development";
process.env.NEXT_PUBLIC_API_BASE_URL_DEV = "http://api.test";

const { default: resolveImageUrl } = await import(
  "../src/lib/resolveImageUrl.js"
);

describe("resolveImageUrl", () => {
  it("prefixes backend-relative paths with the API origin", () => {
    assert.equal(
      resolveImageUrl("/uploads/models/abc.png"),
      "http://api.test/uploads/models/abc.png",
    );
  });

  it("leaves external URLs untouched (old linkimage data)", () => {
    assert.equal(
      resolveImageUrl("https://cdn.example.com/photo.jpg"),
      "https://cdn.example.com/photo.jpg",
    );
    assert.equal(
      resolveImageUrl("//cdn.example.com/photo.jpg"),
      "//cdn.example.com/photo.jpg",
    );
  });

  it("passes through empty and non-string values", () => {
    assert.equal(resolveImageUrl(""), "");
    assert.equal(resolveImageUrl(null), null);
    assert.equal(resolveImageUrl(undefined), undefined);
  });
});
