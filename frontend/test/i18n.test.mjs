import assert from "node:assert/strict";
import { test } from "node:test";
import { translations, getTranslation } from "../src/lib/i18n.mjs";

test("i18n defines translations for both 'id' and 'en'", () => {
  assert.ok(translations.id, "missing id translations");
  assert.ok(translations.en, "missing en translations");
});

test("every category in id exists in en with matching keys", () => {
  const idCategories = Object.keys(translations.id);
  const enCategories = Object.keys(translations.en);

  assert.deepEqual(
    idCategories.sort(),
    enCategories.sort(),
    "id and en categories do not match",
  );

  for (const cat of idCategories) {
    const idKeys = Object.keys(translations.id[cat]);
    const enKeys = Object.keys(translations.en[cat]);
    assert.deepEqual(
      idKeys.sort(),
      enKeys.sort(),
      `keys mismatch in category "${cat}"`,
    );
  }
});

test("getTranslation returns correct string for id and en", () => {
  assert.equal(getTranslation("id", "common.save"), "Simpan");
  assert.equal(getTranslation("en", "common.save"), "Save");

  assert.equal(getTranslation("id", "auth.welcomeBack"), "Selamat datang kembali!");
  assert.equal(getTranslation("en", "auth.welcomeBack"), "Welcome back!");

  assert.equal(getTranslation("id", "sidebar.groupMaster"), "Master");
  assert.equal(getTranslation("en", "sidebar.groupMaster"), "Master");
  assert.equal(getTranslation("id", "sidebar.groupManage"), "Kelola");
  assert.equal(getTranslation("en", "sidebar.groupManage"), "Manage");
  assert.equal(getTranslation("id", "sidebar.groupSystem"), "Sistem");
  assert.equal(getTranslation("en", "sidebar.groupSystem"), "System");

  assert.equal(getTranslation("id", "sidebar.dashboard"), "Dasbor");
  assert.equal(getTranslation("en", "sidebar.dashboard"), "Dashboard");
  assert.equal(getTranslation("id", "sidebar.user"), "Pengguna");
  assert.equal(getTranslation("en", "sidebar.user"), "User");
  assert.equal(getTranslation("id", "sidebar.Auth_Production"), "Autentikasi Produksi");
  assert.equal(getTranslation("en", "sidebar.Auth_Production"), "Auth Production");
  assert.equal(getTranslation("id", "sidebar.registscan"), "Pemindaian");
  assert.equal(getTranslation("en", "sidebar.registscan"), "Scanning");
  assert.equal(getTranslation("id", "sidebar.datascan"), "Data Pindai");
  assert.equal(getTranslation("en", "sidebar.datascan"), "Data Scan");
  assert.equal(getTranslation("id", "sidebar.changelog"), "Log Rilis");
  assert.equal(getTranslation("en", "sidebar.changelog"), "Release Logs");

  assert.equal(getTranslation("id", "changelog.title"), "Log Sistem & Rilis");
  assert.equal(getTranslation("en", "changelog.title"), "System & Release Logs");
});

test("getTranslation returns fallback when key is not found", () => {
  assert.equal(getTranslation("id", "nonexistent.key", "Default Fallback"), "Default Fallback");
  assert.equal(getTranslation("en", "nonexistent.key"), "nonexistent.key");
});

test("getTranslation defaults to 'id' when unknown lang is requested", () => {
  assert.equal(getTranslation("fr", "common.cancel"), "Batal");
});
