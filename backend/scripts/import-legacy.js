const { Client } = require("pg");
const { randomUUID } = require("node:crypto");
const { userRole, accountRole, userDepartment } = require("../lib/user-role");

const TABLES = ["users", "line", "model", "uph", "bomlist", "registscan", "recordscan", "rework_data", "pin"];
const quote = (name) => '"' + name.replaceAll('"', '""') + '"';

async function readRows(db, table) {
  const columns = (await db.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
    [table],
  )).rows;
  if (!columns.length) throw new Error(`Missing source table: ${table}`);
  const select = columns.map(({ column_name: name, data_type: type }) =>
    `${quote(name)}${["numeric", "timestamp without time zone", "timestamp with time zone", "date"].includes(type) ? "::text" : ""} AS ${quote(name)}`,
  ).join(", ");
  return (await db.query(`SELECT ${select} FROM ${quote(table)} ORDER BY id`)).rows;
}

async function insertRows(db, table, rows) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const names = columns.map(quote).join(", ");
  for (let offset = 0; offset < rows.length; offset += 1000) {
    await db.query(
      `INSERT INTO ${quote(table)} (${names}) SELECT ${names} FROM jsonb_populate_recordset(NULL::public.${quote(table)}, $1::jsonb)`,
      [JSON.stringify(rows.slice(offset, offset + 1000))],
    );
  }
}

function prepareUsers(rows, registrations) {
  return rows.filter((row) => {
    if (row.username === "test" && row.roleuser === "user" && row.departement === "test") {
      if (registrations.some((registration) => registration.userid === row.id)) {
        throw new Error("Skipped test account has registrations");
      }
      return false;
    }
    return true;
  }).map((row) => {
    const roleuser = userRole(row);
    if (!roleuser) throw new Error(`Unmapped role for user ID ${row.id}`);
    const fullname = row.username.trim().toLowerCase().replace(/(^|\s)(\p{L})/gu,
      (_, prefix, letter) => prefix + letter.toUpperCase());
    return { ...row, roleuser: accountRole(row), departement: userDepartment(row), fullname };
  });
}

async function importLegacy(source, target, { commit = false, replace = false } = {}) {
  const data = {};
  const report = { mode: commit ? "committed" : "dry-run", tables: {}, skipped_users: 0, weights: 0 };
  await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await target.query("BEGIN");
  try {
    await source.query("SET LOCAL TIME ZONE 'Asia/Jakarta'");
    await target.query("SET LOCAL TIME ZONE 'Asia/Jakarta'");
    await target.query("SET LOCAL lock_timeout = '10s'");
    for (const table of TABLES) data[table] = await readRows(source, table);
    const originalUsers = data.users.length;
    data.users = prepareUsers(data.users, data.registscan);
    report.skipped_users = originalUsers - data.users.length;
    const registrations = new Map(data.registscan.map((row) => [row.id, row]));
    const users = new Set(data.users.map((row) => row.id));
    for (const row of data.registscan) {
      row.use_scale ??= false;
      if (!users.has(row.userid)) throw new Error(`Registration ${row.id} has no imported user`);
    }
    for (const table of ["recordscan", "rework_data"]) {
      for (const row of data[table]) {
        const registration = registrations.get(row.id_regist);
        if (!registration || registration.is_rework !== (table === "rework_data")) {
          throw new Error(`Invalid registration link for ${table} ${row.id}`);
        }
      }
    }
    const allTables = [...TABLES, "weight_check", "repair"];
    await target.query(`LOCK TABLE ${allTables.map(quote).join(", ")} IN ACCESS EXCLUSIVE MODE`);
    for (const table of allTables) {
      const count = Number((await target.query(`SELECT count(*) FROM ${quote(table)}`)).rows[0].count);
      if (count && !replace) throw new Error(`Target ${table} is not empty; replacement requires --replace`);
    }
    if (replace) await target.query(`TRUNCATE ${allTables.map(quote).join(", ")}`);
    for (const table of TABLES) {
      const destinationColumns = (await target.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position", [table],
      )).rows.map((row) => row.column_name);
      const sourceColumns = new Set(Object.keys(data[table][0] || {}));
      const dropped = [...sourceColumns].filter((column) => !destinationColumns.includes(column));
      const allowed = table === "registscan" ? ["use_scale"] : ["recordscan", "rework_data"].includes(table) ? ["measured_kg"] : [];
      if (dropped.some((column) => !allowed.includes(column))) throw new Error(`Unmapped columns in ${table}: ${dropped}`);
      const rows = data[table].map((row) => Object.fromEntries(destinationColumns.map((column) => [column, row[column] ?? null])));
      await insertRows(target, table, rows);
      report.tables[table] = rows.length;
    }
    const weights = [];
    for (const table of ["recordscan", "rework_data"]) {
      for (const scan of data[table]) {
        if (scan.measured_kg === null) continue;
        const registration = registrations.get(scan.id_regist);
        const created_at = scan.timestamps === null ? null : (await target.query(
          "SELECT ($1::timestamp AT TIME ZONE 'Asia/Jakarta')::text AS value", [scan.timestamps],
        )).rows[0].value;
        weights.push({
          id: randomUUID(), id_regist: scan.id_regist, operator_id: registration.userid,
          model: registration.model, unit_type: registration.unit_type, station: registration.subline,
          scale: null, spec_revision: null, min_kg: null, max_kg: null,
          measured_kg: scan.measured_kg, raw: null, verdict: null, created_at,
          scan_id: scan.id, sn: scan.sn, is_legacy: true,
        });
      }
    }
    await insertRows(target, "weight_check", weights);
    report.weights = weights.length;
    // Compare every imported source value, not just row counts. Times are read as
    // database text so wall-clock values never pass through JavaScript Date.
    for (const table of TABLES) {
      const actual = await readRows(target, table);
      if (actual.length !== data[table].length) throw new Error(`Count mismatch: ${table}`);
      const expected = new Map(data[table].map((row) => [row.id, row]));
      for (const row of actual) {
        for (const [column, value] of Object.entries(row)) {
          if (Object.hasOwn(expected.get(row.id), column) && expected.get(row.id)[column] !== value) {
            throw new Error(`Value mismatch: ${table}.${column}, ID ${row.id}`);
          }
          if (!Object.hasOwn(expected.get(row.id), column) && value !== null) {
            throw new Error(`Expected NULL: ${table}.${column}`);
          }
        }
      }
    }
    const actualWeights = await readRows(target, "weight_check");
    if (actualWeights.length !== weights.length) throw new Error("Weight count mismatch");
    const expectedWeights = new Map(weights.map((row) => [row.id, row]));
    for (const row of actualWeights) {
      if (JSON.stringify(row) !== JSON.stringify(Object.fromEntries(Object.keys(row).map((key) => [key, expectedWeights.get(row.id)[key]])))) {
        throw new Error(`Weight mismatch: ${row.id}`);
      }
    }
    await target.query(commit ? "COMMIT" : "ROLLBACK");
    await source.query("ROLLBACK");
    return report;
  } catch (error) {
    await target.query("ROLLBACK");
    await source.query("ROLLBACK");
    throw error;
  }
}

async function main() {
  require("dotenv").config({ path: require("node:path").resolve(__dirname, "../.env"), quiet: true });
  const sourceUrl = process.env.LEGACY_DATABASE_URL;
  const targetUrl = process.env.DATABASE_URL;
  if (!sourceUrl || !targetUrl || new URL(sourceUrl).pathname === new URL(targetUrl).pathname) {
    throw new Error("Set distinct LEGACY_DATABASE_URL and DATABASE_URL");
  }
  for (const url of [sourceUrl, targetUrl]) {
    if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)) throw new Error("Local databases only");
  }
  const source = new Client({ connectionString: sourceUrl });
  const target = new Client({ connectionString: targetUrl });
  try {
    await source.connect();
    await target.connect();
    let backup;
    if (process.argv.includes("--replace") && process.argv.includes("--commit")) {
      const fs = require("node:fs");
      const path = require("node:path");
      const { spawnSync } = require("node:child_process");
      const url = new URL(targetUrl);
      const directory = path.join(require("node:os").homedir(), "Developer/gas/database-backups");
      fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
      backup = path.join(directory, `${url.pathname.slice(1)}-before-import-${new Date().toISOString().replace(/[:.]/g, "-")}.dump`);
      const env = {
        ...process.env, PGHOST: url.hostname, PGPORT: url.port || "5432",
        PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
        PGDATABASE: url.pathname.slice(1),
      };
      fs.closeSync(fs.openSync(backup, "wx", 0o600));
      const dump = spawnSync("pg_dump", ["--format=custom", "--no-owner", "--no-privileges", "--file", backup], { env, encoding: "utf8" });
      if (dump.status !== 0) throw new Error(`Target backup failed: ${dump.stderr || dump.error?.message}`);
      const verify = spawnSync("pg_restore", ["--list", backup], { encoding: "utf8" });
      if (verify.status !== 0 || !fs.statSync(backup).size) throw new Error("Target backup verification failed");
    }
    console.log(JSON.stringify({ backup, ...await importLegacy(source, target, {
      commit: process.argv.includes("--commit"), replace: process.argv.includes("--replace"),
    }) }, null, 2));
  } finally {
    await source.end();
    await target.end();
  }
}

if (require.main === module) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
module.exports = { importLegacy, prepareUsers };
