const test = require("node:test");
const assert = require("node:assert/strict");
const { prepareUsers } = require("../scripts/import-legacy");

test("legacy user roles use department only for legacy user accounts", () => {
  const rows = [
    { id: "1", username: "administrator", roleuser: "superuser", departement: "IT", hash: "unchanged" },
    { id: "2", username: "planning", roleuser: "user", departement: "ppc" },
    { id: "3", username: "engineering", roleuser: "eng", departement: "ENG" },
    { id: "4", username: "test", roleuser: "user", departement: "test" },
  ];
  const migrated = prepareUsers(rows, []);
  assert.deepEqual(migrated.map((row) => row.roleuser), ["superuser", "user", "user"]);
  assert.equal(migrated[0].hash, "unchanged");
  assert.equal(migrated[0].departement, "IT");
  assert.equal(migrated[1].departement, "ppc");
  assert.equal(migrated[2].departement, "ENG");
  assert.equal(migrated[0].fullname, "Administrator");
  assert.equal(rows[0].roleuser, "superuser");
  assert.throws(() => prepareUsers(rows, [{ userid: "4" }]), /has registrations/);
});

test("imported full names capitalize each username word", () => {
  const [row] = prepareUsers([
    { id: "1", username: "  YOGA pangestu  ", roleuser: "superuser", departement: "IT" },
  ], []);
  assert.equal(row.fullname, "Yoga Pangestu");
  assert.equal(row.username, "  YOGA pangestu  ");
});

test("unknown departments are rejected without granting a fallback role", () => {
  assert.throws(() => prepareUsers([
    { id: "unknown", username: "other", roleuser: "user", departement: "test" },
  ], []), /Unmapped role/);
});

test("historical weights retain unknown evidence without weakening new checks", {
  skip: !process.env.LEGACY_IMPORT_TEST_DATABASE_URL,
}, async () => {
  const { Client } = require("pg");
  const { randomUUID } = require("node:crypto");
  const db = new Client({ connectionString: process.env.LEGACY_IMPORT_TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query("BEGIN");
    const row = (await db.query("SELECT * FROM weight_check WHERE is_legacy LIMIT 1")).rows[0];
    assert.ok(row);
    assert.ok(row.scan_id);
    assert.equal(row.verdict, null);
    for (const field of ["scale", "spec_revision", "min_kg", "max_kg", "raw"]) assert.equal(row[field], null);
    for (const change of ["verdict='PASS'", "is_legacy=false"]) {
      await db.query("SAVEPOINT invalid_weight");
      await assert.rejects(db.query(`UPDATE weight_check SET ${change} WHERE id=$1`, [row.id]), { code: "23514" });
      await db.query("ROLLBACK TO SAVEPOINT invalid_weight");
    }
    const id = randomUUID();
    await db.query(`INSERT INTO weight_check
      (id,id_regist,operator_id,model,unit_type,station,spec_revision,min_kg,max_kg,measured_kg,raw,verdict)
      VALUES ($1,$2,$3,$4,$5,$6,'test-spec',0.1,0.5,0.3,'ST,NT,+ 00.3000kg','PASS')`,
    [id, row.id_regist, row.operator_id, row.model, row.unit_type, row.station]);
    await db.query("SAVEPOINT invalid_new_weight");
    await assert.rejects(db.query("UPDATE weight_check SET raw=NULL WHERE id=$1", [id]), { code: "23514" });
    await db.query("ROLLBACK TO SAVEPOINT invalid_new_weight");
    assert.equal((await db.query("SELECT is_legacy FROM weight_check WHERE id=$1", [id])).rows[0].is_legacy, false);
  } finally {
    await db.query("ROLLBACK");
    await db.end();
  }
});
