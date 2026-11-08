// End-to-end browser test of the "Biểu mẫu Word v3" workspace (menu page): list, filters, activate, delete,
// "Nâng cấp lên v3" of a real v2 template (mau01, converted by the real KLTN-BE MarkerToSdtMigrator), editing the
// upgraded template in SuperDoc, filling it (real SdtFillService) and creating a new template from a Word file.
// Needs KLTN-BE compiled (mvn compile). Run: node tests/docx-scan/v3-workspace.browser.mjs   (BROWSER_CHANNEL=msedge)
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { assertOpensInWord } from "../acceptance/wordCheck.mjs";

const FIX = "tests/v3-fixtures";
const OUT = `${FIX}/out`;
const BE = process.env.KLTN_BE || "../KLTN-BE";
const V2 = `${BE}/src/test/resources/docx-marker/mau01`;
await mkdir(OUT, { recursive: true });
if (!existsSync(`${BE}/target/cp.txt`)) {
  execFileSync(process.platform === "win32" ? "mvnw.cmd" : "./mvnw", ["-q", "-o", "dependency:build-classpath", "-Dmdep.outputFile=target/cp.txt"],
    { cwd: BE, stdio: "inherit", shell: process.platform === "win32" });
}
const CP = [`${BE}/target/classes`, (await readFile(`${BE}/target/cp.txt`, "utf8")).trim()].join(path.delimiter);
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const source = await readFile(`${FIX}/source.docx`);
const v2Original = await readFile(`${V2}/original.docx`);

/** The real backend conversion (same classes the /v3-upgrade endpoint uses). */
const migrate = async () => {
  execFileSync("java", ["-cp", CP, `${FIX}/MigrateCli.java`, `${V2}/original.docx`, `${V2}/compiled.docx`, `${V2}/fields.json`,
    `${OUT}/upgraded.docx`, `${OUT}/upgrade-report.json`], { stdio: "inherit" });
  return { docx: await readFile(`${OUT}/upgraded.docx`), report: JSON.parse(await readFile(`${OUT}/upgrade-report.json`, "utf8")) };
};
const fill = async (docx, fields, values) => {
  await writeFile(`${OUT}/ws-compiled.docx`, docx);
  await writeFile(`${OUT}/ws-fields.json`, JSON.stringify(fields));
  await writeFile(`${OUT}/ws-values.json`, JSON.stringify(values));
  execFileSync("java", ["-cp", CP, `${FIX}/FillCli.java`, `${OUT}/ws-compiled.docx`, `${OUT}/ws-fields.json`, `${OUT}/ws-values.json`, `${OUT}/ws-filled.docx`], { stdio: "inherit" });
  return readFile(`${OUT}/ws-filled.docx`);
};

const templates = [
  { id: "v3-a", name: "Phiếu đánh giá viên chức", engineVersion: "v3", status: "DRAFT", fieldCount: 4, originalFileName: "phieu.docx", templateType: "MAU_1", targetAudience: "Viên chức/Người lao động", createdAt: "2026-11-01T08:00:00Z", innovationRoundId: null },
  { id: "v2-b", name: "Mẫu 01 - Danh sách tác giả", engineVersion: "v2", status: "ACTIVE", fieldCount: 3, originalFileName: "mau01.docx", templateType: "MAU_1", targetAudience: "Viên chức/Người lao động", createdAt: "2026-10-01T08:00:00Z", innovationRoundId: "r1", innovationRoundName: "Đợt sáng kiến 2026" },
  { id: "v1-c", name: "Mẫu cũ chưa marker", engineVersion: "v1", status: "ACTIVE", fieldCount: 5, originalFileName: "cu.docx", templateType: "MAU_2", targetAudience: "Đơn vị/Khoa/Viện", createdAt: "2026-09-01T08:00:00Z", innovationRoundId: "r1", innovationRoundName: "Đợt sáng kiến 2026" },
];
let upgraded = null; // { docx, fields }
const calls = { dryRun: 0, upgrade: 0, activate: 0, deleted: [], list: 0, saved: null };

const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
const log = (...a) => console.log("•", ...a);
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await (await fetch(base + "/tests/fixtures/v3-workspace.html")).text();
  server.middlewares.use("/test-api", async (req, res, next) => {
    try {
      const url = new URL(req.url, base);
      const json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ code: 1000, result: o })); };
      const body = async () => { const c = []; for await (const x of req) c.push(x); return JSON.parse(Buffer.concat(c).toString("utf8")); };
      const p = url.pathname;
      if (p === "/api/form-templates/all") { calls.list++; return json(templates); }
      if (p === "/api/form-templates/v2-b/marker-versions" && req.method === "POST") {
        const c = []; for await (const x of req) c.push(x);
        const form = await new Request(url, { method: "POST", headers: req.headers, body: Buffer.concat(c) }).formData();
        calls.saved = JSON.parse(await form.get("metadata").text());
        upgraded = { docx: Buffer.from(await form.get("compiled").arrayBuffer()), fields: calls.saved.fields };
        return json({ id: "v2-b", name: calls.saved.name, status: "DRAFT", version: { id: "ver-2", versionNumber: 3, engineVersion: "v3", schemaVersion: 2 } });
      }
      if (p === "/api/innovation-rounds") return json({ content: [{ id: "r1", name: "Đợt sáng kiến 2026" }], pageNumber: 0, pageSize: 100, totalElements: 1, totalPages: 1, hasNext: false, hasPrevious: false });
      if (p === "/api/form-templates/v3-a/activate") { calls.activate++; templates[0].status = "ACTIVE"; return json(null); }
      if (req.method === "DELETE" && p.startsWith("/api/form-templates/")) {
        const id = p.split("/").pop(); calls.deleted.push(id);
        templates.splice(templates.findIndex((t) => t.id === id), 1);
        return json(null);
      }
      if (p === "/api/form-templates/v2-b/v3-upgrade") {
        const dryRun = url.searchParams.get("dryRun") === "true";
        const { docx, report } = await migrate();
        if (dryRun) { calls.dryRun++; return json({ templateId: "v2-b", convertedMarkers: report.convertedMarkers, fieldCount: report.fields.length, warnings: report.warnings, version: null }); }
        calls.upgrade++;
        upgraded = { docx, fields: report.fields };
        Object.assign(templates[1], { engineVersion: "v3", status: "DRAFT" });
        return json({ templateId: "v2-b", convertedMarkers: report.convertedMarkers, fieldCount: report.fields.length, warnings: [], version: { id: "ver-2", versionNumber: 2, engineVersion: "v3", schemaVersion: 2 } });
      }
      if (p === "/api/form-templates/v2-b" && upgraded) {
        return json({ id: "v2-b", name: templates[1].name, engineVersion: "v3", originalFileName: "mau01.docx", status: "DRAFT", fields: [], templateType: "MAU_1", targetAudience: "Viên chức/Người lao động",
          version: { id: "ver-2", versionNumber: 2, engineVersion: "v3", schemaVersion: 2, fieldsV2Json: upgraded.fields } });
      }
      if (p === "/api/form-templates/v2-b/marker-versions/ver-2/original") { res.setHeader("Content-Type", DOCX); return res.end(v2Original); }
      if (p === "/api/form-templates/v2-b/marker-versions/ver-2/compiled") { res.setHeader("Content-Type", DOCX); return res.end(upgraded.docx); }
      if (p === "/api/form-templates/v2-b/marker-versions") return json([{ id: "ver-2", versionNumber: 2, engineVersion: "v3" }, { id: "ver-1", versionNumber: 1, engineVersion: "v2", archived: true }]);
      if (p === "/api/form-templates/v2-b/marker-preview") {
        const request = await body();
        res.setHeader("Content-Type", DOCX);
        return res.end(await fill(upgraded.docx, upgraded.fields, request.values));
      }
      if (p === "/api/form-templates/v3/analyze") return json({ tables: [], controls: [], problems: [] });
      res.statusCode = 404; res.end("{}");
    } catch (e) { next(e); }
  });
  server.middlewares.stack.unshift(server.middlewares.stack.pop());

  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/\/templates-v3(\/.*)?$/, (route) => route.fulfill({ contentType: "text/html", body: html }));
  const rows = page.locator("[data-template-row]");

  // 1. List: v3 tab, "Cần nâng cấp" tab, scope filter, search
  await page.goto(base + "/templates-v3");
  await page.getByRole("heading", { name: "Biểu mẫu Word v3" }).waitFor();
  await rows.first().waitFor();
  assert.equal(await rows.count(), 1, "thẻ v3 chỉ có biểu mẫu v3");
  assert.ok((await rows.first().innerText()).includes("Phiếu đánh giá viên chức"));
  await page.getByRole("tab", { name: /Cần nâng cấp/ }).click();
  assert.equal(await rows.count(), 2);
  await page.getByLabel("Phạm vi").selectOption("library");
  assert.equal(await rows.count(), 0, "lọc thư viện: không có mẫu cũ");
  await page.getByLabel("Phạm vi").selectOption("r1");
  assert.equal(await rows.count(), 2);
  await page.getByLabel("Tìm biểu mẫu").fill("danh sách");
  assert.equal(await rows.count(), 1);
  await page.getByLabel("Tìm biểu mẫu").fill("");
  assert.ok(await page.locator('[data-template-row="v1-c"]').getByRole("button", { name: "Tạo lại trên v3" }).isVisible(), "v1 không có marker: tạo lại");
  log("Danh sách: thẻ v3 / cần nâng cấp, lọc phạm vi, tìm kiếm");

  // 2. Delete a template (confirmation dialog)
  await page.getByRole("button", { name: "Xoá Mẫu cũ chưa marker" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xoá", exact: true }).click();
  await page.locator('[data-template-row="v1-c"]').waitFor({ state: "detached" });
  assert.deepEqual(calls.deleted, ["v1-c"]);
  log("Xoá biểu mẫu có hộp xác nhận");

  // 3. Upgrade v2 → v3: dry run report, then convert and open the editor
  await page.locator('[data-template-row="v2-b"]').getByRole("button", { name: "Nâng cấp lên v3" }).click();
  const report = page.locator("[data-upgrade-report]");
  await report.waitFor();
  assert.match(await report.innerText(), /\d+ marker sẽ thành biến Word/);
  assert.match(await report.innerText(), /3 trường giữ nguyên cấu hình/);
  assert.equal(calls.dryRun, 1); assert.equal(calls.upgrade, 0, "chạy thử không lưu");
  await page.getByRole("button", { name: /Nâng cấp & mở trình soạn thảo/ }).click();
  await page.waitForURL(/\/templates-v3\/v2-b$/);
  assert.equal(calls.upgrade, 1);
  await page.locator(".superdoc-page").first().waitFor();
  const list = page.getByRole("list", { name: "Danh sách biến" });
  for (const name of ["ngay_thang_nam", "danh_sach", "tac_gia_sang_kien"]) await list.getByText(`[${name}]`, { exact: true }).waitFor();
  assert.ok(await page.locator('[data-sdt-tag="kltn:ngay_thang_nam"]').count() > 0, "biến ngày hiện trong trang");
  assert.ok(await page.locator('[data-sdt-tag^="kltn:danh_sach."]').count() > 0, "cột bảng hiện trong trang");
  assert.ok(await page.locator(".superdoc-page img").count() > 0, "khung chữ ký hiện trong trang");
  assert.equal(await page.getByLabel("Tên template").inputValue(), "Mẫu 01 - Danh sách tác giả");
  // every converted variable is found in the Word document by the editor (no "chưa đặt" badge)
  await page.waitForFunction(() => {
    const items = document.querySelector('[aria-label="Danh sách biến"]')?.textContent ?? "";
    return items.includes("[tac_gia_sang_kien]") && !items.includes("chưa đặt");
  });
  const editorText = await page.locator(".superdoc-page").first().innerText();
  assert.ok(!editorText.includes("{{"), "không còn marker v2");
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await page.getByText("Không phát hiện vấn đề. Có thể lưu.").waitFor();
  await page.screenshot({ path: `${OUT}/workspace-upgraded.png` });
  log("Nâng cấp mau01 v2 → v3 (chạy thử, chuyển thật), mở trong trình soạn thảo Word với đủ 3 biến");

  // 3b. Save → back to the list it came from, which loads again and highlights the template
  const listCallsBefore = calls.list;
  await page.getByRole("button", { name: "Lưu mẫu" }).click();
  await page.waitForURL(/\/templates-v3$/);
  await page.locator('[data-template-row="v2-b"][data-just-saved]').waitFor();
  assert.ok(calls.list > listCallsBefore, "danh sách được tải lại sau khi lưu");
  assert.equal(calls.saved.engineVersion, "v3");
  assert.ok(await page.locator('[data-template-row="v2-b"]').getByText("Vừa lưu").isVisible());
  log("Lưu mẫu → quay về danh sách, danh sách tải lại, dòng vừa lưu được đánh dấu");

  // 4. Try out the upgraded template: form + Word preview filled by the real backend
  await page.locator('[data-template-row="v2-b"]').getByRole("button", { name: "Điền thử" }).click();
  await page.waitForURL(/\/templates-v3\/v2-b\/fill$/);
  await page.getByRole("button", { name: "Điền dữ liệu mẫu" }).click();
  await page.getByRole("button", { name: "Xem trước bản Word" }).click();
  const viewer = page.locator("[data-docx-viewer]");
  await viewer.locator(".superdoc-page").first().waitFor();
  await viewer.getByText("Nguyễn Văn A").first().waitFor();
  assert.ok(!(await viewer.innerText()).includes("[tac_gia_sang_kien]"), "chữ ký đã được thay");
  assert.ok(await viewer.locator(".superdoc-page img").count() > 0, "chữ ký mẫu hiện trong bản xem trước");
  assertOpensInWord(`${OUT}/upgraded.docx`, `${OUT}/ws-filled.docx`);
  log("Điền thử mẫu đã nâng cấp: bảng, ngày, chữ ký đúng chỗ; MS Word mở được");

  // 5. Back to the list: activate, then create a new template from a Word file
  await page.goto(base + "/templates-v3");
  await rows.first().waitFor();
  assert.equal(await rows.count(), 2, "mẫu vừa nâng cấp đã sang thẻ v3");
  await page.locator('[data-template-row="v3-a"]').getByRole("button", { name: "Kích hoạt" }).click();
  await page.locator('[data-template-row="v3-a"]').getByText("Đang dùng").waitFor();
  assert.equal(calls.activate, 1);
  log("Kích hoạt biểu mẫu nháp");

  await page.getByRole("button", { name: "Tạo biểu mẫu mới" }).click();
  const dialog = page.locator("[data-create-dialog]");
  assert.ok(await dialog.getByRole("button", { name: "Mở trình soạn thảo" }).isDisabled(), "cần chọn file trước");
  await dialog.getByLabel("File Word").setInputFiles({ name: "Phieu danh gia.docx", mimeType: DOCX, buffer: source });
  assert.equal(await dialog.getByLabel("Tên biểu mẫu").inputValue(), "Phieu danh gia");
  await dialog.getByLabel("Tên biểu mẫu").fill("Phiếu đánh giá 2026");
  await dialog.getByLabel("Phạm vi").selectOption("r1");
  await dialog.getByRole("button", { name: "Mở trình soạn thảo" }).click();
  await page.waitForURL(/\/templates-v3\/new$/);
  await page.locator(".superdoc-page").first().waitFor();
  assert.equal(await page.getByLabel("Tên template").inputValue(), "Phiếu đánh giá 2026");
  await page.getByRole("button", { name: "Đóng" }).click();
  await page.waitForURL(/\/templates-v3$/);
  log("Tạo biểu mẫu mới: chọn file Word, tên, phạm vi → mở trình soạn thảo; Đóng quay về danh sách");

  assert.deepEqual(errors, [], "không có lỗi JS");
  console.log("V3 WORKSPACE BROWSER TEST: PASS");
} finally {
  await browser?.close();
  await server.close();
}
