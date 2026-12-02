import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = new URL("../", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("MainLayout owns the only page padding", () => {
  assert.match(read("src/components/layout/MainLayout.jsx"), /<main[^>]*p-4 md:p-6/);
});

test("only PageContainer renders page titles", () => {
  const offenders = walk(join(root, "src/app")).filter(
    (f) => /\.jsx$/.test(f) && !/auth\/login/.test(f) && /<h1/.test(readFileSync(f, "utf8")),
  );
  assert.deepEqual(offenders, []);
});

test("PageContainer renders title and actions", () => {
  const src = read("src/components/layout/PageContainer.jsx");
  assert.match(src, /<h1/);
  assert.match(src, /actions/);
});

test("form and detail pages put title and back button in PageContainer, actions below the card", () => {
  const pages = [
    "master/models/create", "master/models/edit/[id]",
    "master/bomlists/create", "master/bomlists/edit/[id]", "master/bomlists/[id]",
    "manage/scannings/create", "manage/scannings/edit/[id]", "manage/scannings/[id]",
    "manage/scannings/scan/[id]",
  ];
  for (const p of pages) {
    assert.match(read(`src/app/${p}/page.jsx`), /<PageContainer[\s\S]*?title=(?:"[^"]+"|\{[^}]+\})[\s\S]*?actions=\{\s*(?:<div[^>]*>\s*)?<BtnBack/, p);
  }
  for (const f of ["Model", "Bomlist", "RegisScan"]) {
    const src = read(`src/components/form/form${f}.jsx`);
    assert.match(src, /<FormCard/, f);
    assert.doesNotMatch(src, /BtnBack|BtnSave/, f);
    assert.match(src, /grid/, f);
  }
  const userFormSrc = read("src/components/form/formUser.jsx");
  assert.doesNotMatch(userFormSrc, /<FormCard|BtnBack/, "formUser.jsx");
  assert.match(userFormSrc, /onCancel/, "formUser.jsx");
  assert.match(read("src/components/common/FormCard.jsx"), /justify-end/);
  assert.match(read("src/components/form/formRecord.jsx"), /bg-surface-container-low/);
  assert.match(read("src/components/form/formRecord.jsx"), /grid/);
});

test("page titles match sidebar menu labels", () => {
  const expected = [
    ["src/app/dashboard/page.jsx", 'title="Dashboard"'],
    ["src/app/master/bomlists/BomlistClient.jsx", 'title="Bomlist"'],
    ["src/app/manage/scannings/RegistScanClient.jsx", 'title={isExportOnly ? "Rework" : "Scanning"}'],
    ["src/app/master/users/dashboardClient.jsx", 'title="User"'],
    ["src/app/system/pins/create/page.jsx", 'title="Auth Production"'],
    ["src/app/master/models/ModelClient.jsx", 'title="Model"'],
    ["src/app/master/lines/page.jsx", 'title="Line"'],
    ["src/app/master/uph/page.jsx", 'title="UPH"'],
  ];
  for (const [file, text] of expected) {
    assert.ok(read(file).includes(text), `${file} missing ${text}`);
  }
  assert.match(read("src/components/DataTable.jsx"), /sm:w-fit whitespace-nowrap/);
  assert.match(read("src/components/common/Select.jsx"), /min-w-full w-max/);
  for (const f of [
    "src/app/manage/scannings/RegistScanClient.jsx",
    "src/app/master/models/ModelClient.jsx",
    "src/app/master/users/dashboardClient.jsx",
    "src/app/master/uph/page.jsx",
  ]) {
    assert.match(read(f), /badgeClass/, f);
  }
  const catSrc = read("src/lib/categories.js");
  assert.match(catSrc, /export const badgeClass/);
  assert.match(catSrc, /IDU.*ODU.*CASSETTE.*PORTABLE/s);
  assert.match(
    read("src/components/common/Button.jsx"),
    /bg-on-primary-container hover:bg-primary/,
  );
  const sidebarSrc = read("src/components/layout/Sidebar.jsx");
  assert.doesNotMatch(sidebarSrc, /isHovered|onMouseEnter/);
  assert.match(sidebarSrc, /placement="right"/);
  assert.match(sidebarSrc, /menuGroups/);
  assert.match(sidebarSrc, /sidebar\.groupMaster/);
  assert.match(sidebarSrc, /sidebar\.groupManage/);
  assert.match(sidebarSrc, /sidebar\.groupSystem/);
  assert.doesNotMatch(sidebarSrc, /border-outline-variant.*border-t/);
  assert.match(read("src/components/common/Tooltip.jsx"), /placement === "right"/);
  const detailScanSrc = read("src/app/manage/scannings/[id]/page.jsx");
  assert.match(detailScanSrc, /Spesifikasi Barcode \/ Komponen/);
  // Detail page is read-only: the action row (scan/history/edit/delete) was
  // removed, only the back action in the header remains.
  assert.match(detailScanSrc, /actions=\{<BtnBack url="\/manage\/scannings"\s*\/>\}/);
  assert.doesNotMatch(detailScanSrc, /BtnDelete|BtnEdit|handleDelete|Mulai Scan/);
  // Icon-only History button must close right after its single expression child:
  // Button derives tooltip + aria-label only for a string child, so an extra
  // <span> sibling silently kills the tooltip.
  assert.match(
    read("src/app/manage/scannings/RegistScanClient.jsx"),
    />\s*\{\s*lang === "en" \? "History" : "Riwayat"\s*\}\s*<\/Button>/,
  );
  for (const [f, text] of [
    ["src/app/manage/scannings/[id]/page.jsx", 'title="Detail Scanning"'],
    ["src/app/manage/scannings/create/page.jsx", 'title="Tambah Scanning"'],
    ["src/app/manage/scannings/edit/[id]/page.jsx", 'title="Edit Scanning"'],
    ["src/app/manage/scannings/history/HistoryClient.jsx", 'title="Riwayat Scanning"'],
  ]) {
    assert.ok(read(f).includes(text), `${f} missing ${text}`);
  }
  for (const f of [
    "src/components/form/formRegisScan.jsx",
    "src/components/form/formBomlist.jsx",
    "src/components/form/formUser.jsx",
    "src/components/form/formModel.jsx",
    "src/components/form/formRecord.jsx",
    "src/components/form/formLine.jsx",
    "src/components/form/formPin.jsx",
    "src/components/form/formScanView.jsx",
    "src/components/form/formUph.jsx",
  ]) {
    assert.match(read(f), /Masukkan /, f);
  }
  const userListSrc = read("src/app/master/users/dashboardClient.jsx");
  assert.doesNotMatch(userListSrc, /BtnDetail/);
  assert.match(userListSrc, /BtnDelete/);
});

test("AlertSuccess and AlertError delegate to Toast component", () => {
  const successSrc = read("src/components/alert/success.jsx");
  const errorSrc = read("src/components/alert/error.jsx");
  const toastSrc = read("src/components/alert/toast.jsx");
  assert.match(successSrc, /Toast\s+type="success"/);
  assert.match(errorSrc, /Toast\s+type="error"/);
  assert.match(toastSrc, /bg-white\s+border-l-4/);
  assert.match(toastSrc, /aria-label="Tutup notifikasi"/);
});

test("create, edit, and delete flows trigger alert/toast notifications across all modules", () => {
  // User
  const userDashboardSrc = read("src/app/master/users/dashboardClient.jsx");
  assert.doesNotMatch(userDashboardSrc, /alertMsg/);
  assert.match(userDashboardSrc, /<AlertSuccess\s+text=\{alert\}\s*\/>/);
  assert.match(userDashboardSrc, /setAlert\("User berhasil di hapus"\)/);
  assert.match(userDashboardSrc, /setAlert\("User berhasil di update"\)/);
  assert.match(userDashboardSrc, /setAlert\("user berhasil di tambahkan"\)/);
  assert.match(userDashboardSrc, /actions=\{<BtnCreate onClick=/);
  assert.match(userDashboardSrc, /<dialog ref=\{createDialogRef\}/);
  assert.match(userDashboardSrc, /<dialog ref=\{editDialogRef\}/);

  // Model
  assert.match(read("src/app/master/models/edit/[id]/page.jsx"), /router\.push\("\/master\/models\?alert=Data berhasil di update"\)/);
  assert.match(read("src/app/master/models/create/page.jsx"), /router\.push\("\/master\/models\?alert=Data berhasil di tambahkan"\)/);

  // Bomlist
  assert.match(read("src/app/master/bomlists/edit/[id]/page.jsx"), /router\.push\("\/master\/bomlists\?alert=Data berhasil di update"\)/);
  assert.match(read("src/app/master/bomlists/create/page.jsx"), /router\.push\("\/master\/bomlists\?alert=Data Berhasil di tambahkan"\)/);

  // Line
  assert.match(read("src/app/master/lines/page.jsx"), /setAlert\("Data line berhasil di tambahkan"\)/);
  assert.match(read("src/app/master/lines/page.jsx"), /setAlert\("Data line berhasil di hapus"\)/);

  // UPH
  assert.match(read("src/app/master/uph/page.jsx"), /setAlert\("Data UPH berhasil di tambahkan"\)/);
  assert.match(read("src/app/master/uph/page.jsx"), /setAlert\("Data UPH berhasil di hapus"\)/);
  assert.match(read("src/app/master/uph/page.jsx"), /actions=\{<BtnCreate onClick=/);
  assert.match(read("src/app/master/uph/page.jsx"), /<dialog ref=\{createDialogRef\}/);
  assert.match(read("src/app/master/uph/page.jsx"), /<dialog ref=\{deleteDialogRef\}/);
  assert.match(read("src/app/master/uph/page.jsx"), /deleteDialogRef\.current\?\.showModal\(\)/);

  // Pin
  assert.match(read("src/app/system/pins/create/page.jsx"), /setAlertMsg\("Pin berhasil di hapus"\)/);
  assert.match(read("src/app/system/pins/create/page.jsx"), /actions=\{<BtnCreate onClick=/);
  assert.match(read("src/app/system/pins/create/page.jsx"), /<dialog ref=\{createDialogRef\}/);
  assert.match(read("src/app/system/pins/create/page.jsx"), /<dialog ref=\{deleteDialogRef\}/);
  assert.match(read("src/app/system/pins/create/page.jsx"), /deleteDialogRef\.current\?\.showModal\(\)/);

  // Scanning History
  const historyClientSrc = read("src/app/manage/scannings/history/HistoryClient.jsx");
  assert.match(historyClientSrc, /<dialog[\s\S]*?ref=\{editDialogRef\}/);
  assert.match(historyClientSrc, /editDialogRef\.current\?\.showModal\(\)/);
  assert.match(historyClientSrc, /setAlert\(/);
});

test("DashboardPage renders summary KPI metrics, subline tabs, and UPH hourly matrix", () => {
  const dashboardSrc = read("src/app/dashboard/page.jsx");
  assert.match(dashboardSrc, /Total Output/);
  assert.match(dashboardSrc, /Model Berjalan/);
  assert.match(dashboardSrc, /Output Jam Ini/);
  assert.match(dashboardSrc, /Monitor Produksi per Jam/);
  assert.match(dashboardSrc, /TIME_SLOTS/);
  assert.match(dashboardSrc, /href="\/display"/);
});
