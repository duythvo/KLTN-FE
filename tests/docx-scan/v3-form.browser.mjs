// End-to-end browser test of filling an engine v3 template: sample data, SuperDoc read-only preview, generate.
// Uses the template saved by v3-editor.browser.mjs (tests/v3-fixtures/out) and fills it with the real
// KLTN-BE SdtFillService (KLTN-BE must be compiled; its dependency classpath is exported on first run).
// Run: node tests/docx-scan/v3-editor.browser.mjs && node tests/docx-scan/v3-form.browser.mjs   (BROWSER_CHANNEL=msedge)
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import JSZip from "jszip";
import { assertOpensInWord } from "../acceptance/wordCheck.mjs";

const FIX = "tests/v3-fixtures";
const OUT = `${FIX}/out`;
const BE = process.env.KLTN_BE || "../KLTN-BE";
if (!existsSync(`${OUT}/compiled.docx`)) throw new Error("Chạy tests/docx-scan/v3-editor.browser.mjs trước để có template v3 đã lưu.");
if (!existsSync(`${BE}/target/cp.txt`)) {
  execFileSync(process.platform === "win32" ? "mvnw.cmd" : "./mvnw", ["-q", "-o", "dependency:build-classpath", "-Dmdep.outputFile=target/cp.txt"],
    { cwd: BE, stdio: "inherit", shell: process.platform === "win32" });
}
const FILL_CP = [`${BE}/target/classes`, (await readFile(`${BE}/target/cp.txt`, "utf8")).trim()].join(path.delimiter);
const metadata = JSON.parse(await readFile(`${OUT}/metadata.json`, "utf8"));
const fill = async (values, name) => {
  await writeFile(`${OUT}/form-fields.json`, JSON.stringify(metadata.fields));
  await writeFile(`${OUT}/form-values.json`, JSON.stringify(values));
  execFileSync("java", ["-cp", FILL_CP, `${FIX}/FillCli.java`, `${OUT}/compiled.docx`, `${OUT}/form-fields.json`, `${OUT}/form-values.json`, `${OUT}/${name}`], { stdio: "inherit" });
  return readFile(`${OUT}/${name}`);
};
const documentXml = async (docx) => (await JSZip.loadAsync(docx)).file("word/document.xml").async("string");

let generated = null;
let previewCalls = 0;
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
const log = (...a) => console.log("•", ...a);
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await (await fetch(base + "/tests/fixtures/v3-form.html")).text();
  const version = { id: "ver-1", versionNumber: 1, engineVersion: "v3", schemaVersion: 2, fieldsV2Json: metadata.fields };
  const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  server.middlewares.use("/test-api", async (req, res, next) => {
    try {
      const url = new URL(req.url, base);
      const json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ code: 1000, result: o })); };
      const body = async () => { const c = []; for await (const x of req) c.push(x); return JSON.parse(Buffer.concat(c).toString("utf8")); };
      if (url.pathname === "/users/my-info") return json({ id: "u1", personalId: "GV001", email: "ngoc@iuh.edu.vn", fullName: "Lê Thị Hồng Ngọc", phoneNumber: "0901234567", departmentName: "Khoa CNTT", noPassword: false, isActive: true, roles: [] });
      if (url.pathname === "/api/form-templates/v3-form") return json({ id: "v3-form", name: metadata.name, engineVersion: "v3", status: "PUBLISHED", fields: [], version });
      if (url.pathname === "/api/form-templates/v3-form/marker-preview") {
        const request = await body();
        assert.equal(request.versionId, "ver-1");
        previewCalls++;
        res.setHeader("Content-Type", DOCX);
        return res.end(await fill(request.values, "form-preview.docx"));
      }
      if (url.pathname === "/api/form-templates/v3-form/marker-generate") {
        const request = await body();
        generated = await fill(request.values, "form-generated.docx");
        return json({ generatedDocumentId: "doc-1", templateVersionId: "ver-1" });
      }
      if (url.pathname === "/api/documents/doc-1/download") { res.setHeader("Content-Type", DOCX); return res.end(generated); }
      res.statusCode = 404; res.end("{}");
    } catch (e) { next(e); }
  });
  server.middlewares.stack.unshift(server.middlewares.stack.pop());

  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/templates/v3-form/test-form", (route) => route.fulfill({ contentType: "text/html", body: html }));
  // signed in: smart fields are prefilled from the profile (/users/my-info)
  await page.addInitScript(() => localStorage.setItem("kltn_token", "test.e30.sig"));
  await page.goto(base + "/templates/v3-form/test-form");
  await page.getByRole("button", { name: "Điền dữ liệu mẫu" }).waitFor();
  log("Mở form điền của template v3");
  await page.waitForFunction(() => document.querySelector("#field-ho_va_ten")?.value === "Lê Thị Hồng Ngọc");
  assert.ok(await page.getByText("Tự điền: Dữ liệu người dùng · Họ và tên").isVisible(), "nhãn trường thông minh");
  log("Trường thông minh [ho_va_ten] tự điền họ tên từ hồ sơ người dùng");

  // 1. Sample data fills every field type with valid values
  await page.getByRole("button", { name: "Điền dữ liệu mẫu" }).click();
  assert.equal(await page.locator("#field-ho_va_ten").inputValue(), "Lê Thị Hồng Ngọc", "dữ liệu mẫu không ghi đè giá trị đã tự điền");
  assert.equal(await page.locator("#field-chuc_vu_chuc_danh").inputValue(), "Giảng viên");
  assert.ok(await page.locator('img[alt="Ảnh đã chọn"]').count() >= 1, "chữ ký mẫu được vẽ");
  assert.equal(await page.locator("[id='field-bang_2.1.ho_va_ten']").inputValue(), "Nguyễn Văn A", "bảng có 2 dòng mẫu");
  log("Điền dữ liệu mẫu: text, chữ ký, bảng 2 dòng");
  await page.locator("#field-ho_va_ten").fill("Trần Thị Bích Ngọc");

  // 2. Read-only Word preview (SuperDoc) of the filled document, nothing stored
  await page.getByRole("button", { name: "Xem trước bản Word" }).click();
  const viewer = page.locator("[data-docx-viewer]");
  await viewer.locator(".superdoc-page").first().waitFor();
  await viewer.getByText("Trần Thị Bích Ngọc").first().waitFor();
  assert.equal(previewCalls, 1);
  assert.equal(generated, null, "xem trước không tạo tài liệu");
  const viewerText = await viewer.innerText();
  assert.ok(!viewerText.includes("[ho_va_ten]") && !viewerText.includes("[chu_ky]"), "không còn placeholder");
  assert.ok(viewerText.includes("Giảng viên"));
  assert.ok(await viewer.locator(".superdoc-page img").count() >= 1, "chữ ký hiện trong bản xem trước");
  assert.equal(await page.locator('[data-sdt-tag^="kltn:"]').count(), 0, "bản xem trước không còn content control");
  const previewXml = await documentXml(await readFile(`${OUT}/form-preview.docx`));
  assert.ok(previewXml.includes("Trần Thị Bích Ngọc") && previewXml.includes("txbxContent"), "giá trị nằm trong ô nổi của biến");
  await page.screenshot({ path: `${OUT}/form-preview.png` });
  log("Xem trước bằng SuperDoc (chỉ xem), giá trị và chữ ký đúng chỗ");

  // 3. Generate: the Word file is downloaded and shown with the same viewer
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tạo & tải Word" }).click();
  await download;
  await page.getByRole("heading", { name: "Bản Word đã tạo" }).waitFor();
  await viewer.last().getByText("Trần Thị Bích Ngọc").first().waitFor();
  const xml = await documentXml(generated);
  assert.ok(!xml.includes('w:val="kltn:'), "tài liệu xuất bản không còn content control");
  assert.ok((xml.match(/Nguyễn Văn A/g) ?? []).length >= 2, "bảng 2 dòng mẫu");
  assertOpensInWord(`${OUT}/form-preview.docx`, `${OUT}/form-generated.docx`);
  log("Tạo & tải Word, hiển thị lại bằng trình xem Word; MS Word mở được bản xem trước và bản tải về");
  assert.deepEqual(errors, [], "không có lỗi JS");
  console.log("V3 FORM BROWSER TEST: PASS");
} finally {
  await browser?.close();
  await server.close();
}
