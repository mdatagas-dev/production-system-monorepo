import assert from "node:assert/strict";
import { test } from "node:test";
import { CURRENT_APP_VERSION, CHANGELOG } from "../src/lib/changelog.js";

const SEMVER_REGEX = /^v\d+\.\d+\.\d+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_CATEGORIES = new Set(["feature", "improvement", "system", "security"]);

test("CURRENT_APP_VERSION is valid SemVer string starting with 'v'", () => {
  assert.ok(typeof CURRENT_APP_VERSION === "string");
  assert.match(CURRENT_APP_VERSION, SEMVER_REGEX);
});

test("CHANGELOG is non-empty array sorted by latest release first", () => {
  assert.ok(Array.isArray(CHANGELOG));
  assert.ok(CHANGELOG.length > 0);
  assert.equal(CHANGELOG[0].version, CURRENT_APP_VERSION);
  assert.equal(CHANGELOG[0].isLatest, true);
});

test("exactly one release is marked as isLatest", () => {
  const latestReleases = CHANGELOG.filter((r) => r.isLatest);
  assert.equal(latestReleases.length, 1);
});

test("every release has required fields and valid schema", () => {
  for (const release of CHANGELOG) {
    assert.match(release.version, SEMVER_REGEX, `Invalid version: ${release.version}`);
    assert.match(release.date, DATE_REGEX, `Invalid date: ${release.date}`);
    assert.ok(release.summaryId && release.summaryId.trim().length > 0, `Missing summaryId for ${release.version}`);
    assert.ok(release.summaryEn && release.summaryEn.trim().length > 0, `Missing summaryEn for ${release.version}`);
    assert.ok(Array.isArray(release.items) && release.items.length > 0, `Empty items in ${release.version}`);

    for (const [idx, item] of release.items.entries()) {
      assert.ok(
        VALID_CATEGORIES.has(item.category),
        `Invalid category "${item.category}" in ${release.version} item ${idx}`,
      );
      assert.ok(item.textId && item.textId.trim().length > 0, `Empty textId in ${release.version} item ${idx}`);
      assert.ok(item.textEn && item.textEn.trim().length > 0, `Empty textEn in ${release.version} item ${idx}`);
    }
  }
});

test('release versions are unique and ordered by descending semantic version', () => {
  const versions = CHANGELOG.map(release => release.version);
  assert.equal(new Set(versions).size, versions.length);
  for (let i = 1; i < versions.length; i++) {
    const newer = versions[i - 1].slice(1).split('.').map(Number);
    const older = versions[i].slice(1).split('.').map(Number);
    const differing = newer.findIndex((value, index) => value !== older[index]);
    assert.ok(differing >= 0 && newer[differing] > older[differing]);
    assert.ok(CHANGELOG[i - 1].date >= CHANGELOG[i].date);
  }
});
