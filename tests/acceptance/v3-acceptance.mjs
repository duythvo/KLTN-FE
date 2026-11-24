// Phase 7 – acceptance run of the Word v3 template editor on the REAL application:
// real login, sidebar menu, KLTN-BE (Spring Boot + Postgres + MinIO), no API mocks.
// Prerequisite: node tests/acceptance/v3-env.mjs up   (isolated DB + backend on :8099)
// Run:          node tests/acceptance/v3-acceptance.mjs   (BROWSER_CHANNEL=msedge)
// Output:       tests/acceptance/out/report.json, report.md, screenshots, generated .docx
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import JSZip from "jszip";
import { assertOpensInWord } from "./wordCheck.mjs";

const API = process.env.ACCEPTANCE_API || "http://localhost:8099";
const OUT = "tests/acceptance/out";
const BE = process.env.KLTN_BE || "../KLTN-BE";
const V2 = `${BE}/src/test/resources/docx-marker/mau01`;
const USER = { personalId: "superadmin", password: "password123" };
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
await mkdir(OUT, { recursive: true });
const source = await readFile("tests/v3-fixtures/source.docx");
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
const NEW_NAME = `NT ${stamp} - Phiếu đánh giá viên chức`;
const V2_NAME = `NT ${stamp} - Mẫu 01 (bản v2 cũ)`;

const results = [];
let current = null;
const step = async (id, title, requirement, body) => {
  current = { id, title, requirement, status: "PASS", notes: [] };
  const started = Date.now();
  try { await body((n) => current.notes.push(n)); }
  catch (e) { current.status = "FAIL"; current.notes.push(String(e?.message ?? e).split("\n")[0]); throw e; }
  finally { current.ms = Date.now() - started; results.push(current); console.log(`${current.status === "PASS" ? "✔" : "✘"} ${id} ${title}${current.notes.length ? " — " + current.notes.join("; ") : ""}`); }
};
const documentXml = async (docx) => (await JSZip.loadAsync(docx)).file("word/document.xml").async("string");

// ------------------------------------------------------------------ backend + seed of a legacy v2 template
const api = async (p, init = {}) => {
  const res = await fetch(API + p, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.code !== 1000) throw new Error(`${p}: ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
  return body.result;
};
const token = (await api("/auth/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(USER) })).token;
const auth = { Authorization: `Bearer ${token}` };
const me = await api("/users/my-info", { headers: auth });
const v2Fields = JSON.parse(await readFile(`${V2}/fields.json`, "utf8"));
const seed = new FormData();
seed.append("metadata", new Blob([JSON.stringify({ name: V2_NAME, engineVersion: "v2", schemaVersion: 1, fields: v2Fields, innovationRoundId: null, templateType: "MAU_1", targetAudience: "Viên chức/Người lao động" })], { type: "application/json" }));
seed.append("original", new Blob([await readFile(`${V2}/original.docx`)], { type: DOCX }), "mau01.docx");
seed.append("compiled", new Blob([await readFile(`${V2}/compiled.docx`)], { type: DOCX }), "compiled.docx");
const legacy = await api("/api/form-templates/marker", { method: "POST", headers: auth, body: seed });
console.log(`• Dữ liệu cũ: biểu mẫu v2 "${V2_NAME}" (${legacy.id}) tạo qua API như hệ thống hiện tại`);

// ------------------------------------------------------------------ frontend (real app, real router)
process.env.VITE_API_BASE_URL = API;
const server = await createServer({ server: { host: "127.0.0.1", port: 5199, strictPort: true }, logLevel: "error" });
let browser;
try {
  await server.listen();
  const base = "http://127.0.0.1:5199"; // 127.0.0.1: "localhost" may resolve to another dev server on ::1
  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
  const panel = page.getByRole("list", { name: "Danh sách biến" });
  const lineWith = (text) => page.locator("[data-pm-start]").filter({ hasText: text }).first();
  const settle = () => page.waitForTimeout(1200);
  let templateId = "";

  await step("NT-01", "Đăng nhập và mở menu Biểu mẫu Word v3", "Trang v3 riêng có trong menu", async (note) => {
    await page.goto(base + "/login");
    await page.locator("#personalId").fill(USER.personalId);
    await page.locator("#password").fill(USER.password);
    await page.locator("#login-submit").click();
    await page.waitForURL("**/dashboard");
    const link = page.getByRole("link", { name: "Biểu mẫu Word v3" });
    if (!(await link.isVisible())) await page.getByText("Quản trị cấp Trường (QLKH)").first().click();
    await link.click();
    await page.waitForURL("**/templates-v3");
    await page.getByRole("heading", { name: "Biểu mẫu Word v3" }).waitFor();
    note(`đăng nhập ${me.fullName}`);
    await shot("01-workspace");
  });

  await step("NT-02", "Tạo biểu mẫu mới từ file Word", "Tải .docx, mở trình soạn thảo Word (SuperDoc)", async () => {
    await page.getByRole("button", { name: "Tạo biểu mẫu mới" }).click();
    const dialog = page.locator("[data-create-dialog]");
    await dialog.getByLabel("File Word").setInputFiles({ name: "phieu-danh-gia.docx", mimeType: DOCX, buffer: source });
    await dialog.getByLabel("Tên biểu mẫu").fill(NEW_NAME);
    await dialog.getByRole("button", { name: "Mở trình soạn thảo" }).click();
    await page.waitForURL("**/templates-v3/new");
    await lineWith("Họ và tên").waitFor();
    await settle();
  });

  await step("NT-03", "Quét bảng có viền ngoài đầy đủ", "Chỉ bảng có viền, header lá làm cột", async (note) => {
    await page.getByRole("button", { name: "Quét tự động" }).click();
    await page.getByRole("menuitem", { name: "Quét bảng" }).click();
    await page.getByText(/Bảng dữ liệu \(1\)/).waitFor();
    await page.getByText(/bảng không có viền ngoài đầy đủ/).waitFor();
    await page.getByRole("button", { name: "Tạo biến cho bảng này" }).click();
    await panel.getByText("BẢNG", { exact: true }).first().waitFor();
    await lineWith("Họ và tên").waitFor();
    await settle();
    const cols = await page.locator('[data-sdt-tag*="."]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("data-sdt-tag")))]);
    assert.ok(cols.length >= 3, `cột bảng: ${cols}`);
    note(`cột: ${cols.map((t) => t.split(".")[1]).join(", ")}`);
  });

  await step("NT-04", "Ctrl + quét chữ tạo biến, gợi ý nguồn dữ liệu, cấu hình ở cột phải", "Ctrl + quét là tạo biến ngay cạnh dòng chữ + cấu hình cột phải", async (note) => {
    const box = await page.evaluate((text) => {
      const runs = [...document.querySelectorAll(".superdoc-text-run")].filter((e) => !e.closest("[data-sdt-tag]"));
      const el = runs.find((e) => e.textContent.startsWith(text));
      el.scrollIntoView({ block: "center" });
      const range = document.createRange();
      range.setStart(el.firstChild, 0); range.setEnd(el.firstChild, text.length);
      const r = range.getBoundingClientRect();
      return { x: r.left, y: r.top + r.height / 2, w: r.width };
    }, "Họ và tên");
    await page.keyboard.down("Control"); // Ctrl + sweep creates a variable; a plain selection is text editing
    await page.mouse.move(box.x + 1, box.y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w - 1, box.y, { steps: 10 });
    await page.mouse.up();
    await page.keyboard.up("Control");
    // created at once, no confirmation; configured in the right-hand column
    await page.locator('[data-sdt-tag="kltn:ho_va_ten"]').first().waitFor();
    const editorCard = page.locator("[data-field-editor]");
    await editorCard.waitFor();
    assert.equal(await editorCard.getByLabel("Loại field").inputValue(), "smart:user_data");
    await settle();
    const line = await page.locator('[data-sdt-tag="kltn:ho_va_ten"]').evaluateAll((els) => {
      for (const e of els) {
        const l = e.closest(".superdoc-line")?.cloneNode(true);
        if (!l) continue;
        l.querySelectorAll(".superdoc-structured-content-inline__label").forEach((x) => x.remove());
        if (l.textContent.includes("Họ và tên")) return l.textContent;
      }
      return els.map((e) => e.outerHTML.slice(0, 120)).join(" | ");
    });
    assert.match(line, /Họ và tên:\s*\[ho_va_ten\]/);
    note("tạo ngay “Họ và tên: [ho_va_ten]”, nguồn: Dữ liệu người dùng · Họ và tên");
  });

  await step("NT-05", "Chèn ô chữ ký nổi", "Biến chữ ký/ảnh có khung, wrap", async () => {
    const l = lineWith("I. KẾT QUẢ");
    await l.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
    const b = await l.boundingBox();
    await page.mouse.click(b.x + 2, b.y + b.height / 2);
    await page.getByRole("button", { name: "Chèn" }).click();
    await page.getByRole("menuitem", { name: "Ô chữ ký" }).click();
    await panel.getByText("[chu_ky]", { exact: true }).waitFor();
    await settle();
    await shot("05-editor");
  });

  await step("NT-06", "Lưu biểu mẫu → quay về danh sách đã tải lại (KLTN-BE kiểm tra biến ↔ Word 1-1)", "Lưu docx + schema; redirect trang trước", async (note) => {
    await page.getByRole("button", { name: "Lưu mẫu" }).click();
    await page.waitForURL(/\/templates-v3$/);
    const savedRow = page.locator("[data-just-saved]");
    await savedRow.waitFor();
    assert.ok((await savedRow.innerText()).includes(NEW_NAME), "dòng vừa lưu là biểu mẫu mới");
    templateId = await savedRow.getAttribute("data-template-row");
    const saved = await api(`/api/form-templates/${templateId}`, { headers: auth });
    assert.equal(saved.engineVersion, "v3");
    const names = saved.version.fieldsV2Json.map((f) => f.name);
    assert.ok(names.includes("ho_va_ten") && names.includes("chu_ky"), names.join(","));
    assert.equal(saved.version.fieldsV2Json.find((f) => f.name === "ho_va_ten").smartType, "user_data");
    const compiled = await fetch(`${API}/api/form-templates/${templateId}/marker-versions/${saved.version.id}/compiled`, { headers: auth });
    await writeFile(`${OUT}/06-template.docx`, Buffer.from(await compiled.arrayBuffer()));
    assertOpensInWord(`${OUT}/06-template.docx`);
    note(`id ${templateId}, ${names.length} biến: ${names.join(", ")}; file mẫu mở được bằng MS Word`);
  });

  await step("NT-07", "Mở lại biểu mẫu đã lưu", "Biến được giữ nguyên trong file Word", async () => {
    await page.locator(`[data-template-row="${templateId}"]`).getByRole("button", { name: "Soạn thảo" }).click();
    await page.waitForURL(`**/templates-v3/${templateId}`);
    await lineWith("Họ và tên").waitFor();
    await panel.getByText("[ho_va_ten]", { exact: true }).waitFor();
    await page.waitForFunction(() => !(document.querySelector('[aria-label="Danh sách biến"]')?.textContent ?? "").includes("chưa đặt"));
  });

  await step("NT-07b", "Lưu lại biểu mẫu đã mở: không tải lại file gốc; file phiên bản được trình duyệt giữ (ETag)", "Tốc độ lưu/mở; dữ liệu nhất quán", async (note) => {
    const before = await api(`/api/form-templates/${templateId}`, { headers: auth });
    const isSave = (r) => r.url().endsWith(`/api/form-templates/${templateId}/marker-versions`) && r.request().method() === "POST";
    const response = page.waitForResponse(isSave);
    await page.getByRole("button", { name: "Lưu mẫu" }).click();
    const res = await response;
    assert.equal(res.status(), 200);
    const timing = res.headers()["server-timing"] ?? "";
    assert.match(timing, /storage;dur=[\d.]+.*db;dur=[\d.]+.*total;dur=[\d.]+/, `Server-Timing: ${timing}`);
    await page.waitForURL(/\/templates-v3$/);
    const after = await api(`/api/form-templates/${templateId}`, { headers: auth });
    assert.notEqual(after.version.id, before.version.id, "phiên bản mới");
    // a sent original is always stored under a new key: the same key proves it was not uploaded again
    assert.equal(after.version.originalFilePath, before.version.originalFilePath, "dùng lại đúng file gốc, không tải lên lần nữa");
    assert.equal(after.version.originalSha256, before.version.originalSha256);
    const url = `${API}/api/form-templates/${templateId}/marker-versions/${after.version.id}/compiled`;
    const first = await fetch(url, { headers: auth });
    const etag = first.headers.get("etag");
    assert.ok(etag && /immutable/.test(first.headers.get("cache-control") ?? ""), `ETag ${etag}, ${first.headers.get("cache-control")}`);
    const again = await fetch(url, { headers: { ...auth, "If-None-Match": etag } });
    assert.equal(again.status, 304, "đã có bản trong bộ nhớ đệm → 304, không tải lại");
    note(`Server-Timing: ${timing}; ETag → 304`);
  });

  await step("NT-08", "Kích hoạt biểu mẫu từ danh sách", "Quản lý vòng đời biểu mẫu", async () => {
    if (!/\/templates-v3$/.test(page.url())) await page.getByRole("button", { name: "Đóng" }).click();
    await page.waitForURL("**/templates-v3");
    const row = page.locator(`[data-template-row="${templateId}"]`);
    await row.waitFor();
    await row.getByRole("button", { name: "Kích hoạt" }).click();
    await row.getByText("Đang dùng").waitFor();
  });

  await step("NT-09", "Điền thử: trường thông minh tự điền, xem trước bản Word, tạo & tải Word", "Điền form → file Word đúng bố cục", async (note) => {
    const row = page.locator(`[data-template-row="${templateId}"]`);
    await row.getByRole("button", { name: "Điền thử" }).click();
    await page.waitForURL(`**/templates-v3/${templateId}/fill`);
    await page.waitForFunction((name) => document.querySelector("#field-ho_va_ten")?.value === name, me.fullName);
    note(`họ tên tự điền: ${me.fullName}`);
    await page.getByRole("button", { name: "Điền dữ liệu mẫu" }).click();
    await page.getByRole("button", { name: "Xem trước bản Word" }).click();
    const viewer = page.locator("[data-docx-viewer]");
    await viewer.getByText(me.fullName).first().waitFor();
    assert.ok(await viewer.locator(".superdoc-page img").count() > 0, "chữ ký trong bản xem trước");
    await shot("09-preview");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Tạo & tải Word" }).click();
    const file = await download;
    const docx = await readFile(await file.path());
    await writeFile(`${OUT}/09-generated.docx`, docx);
    const xml = await documentXml(docx);
    assert.ok(xml.includes(me.fullName), "giá trị trong file Word");
    assert.ok(!xml.includes('w:val="kltn:'), "file xuất không còn content control");
    assert.ok(!xml.includes("[ho_va_ten]"), "không còn placeholder");
    assertOpensInWord(`${OUT}/09-generated.docx`);
    note(`tải về ${file.suggestedFilename()} (${Math.round(docx.length / 1024)} KB), MS Word mở được`);
  });

  await step("NT-10", "Nâng cấp biểu mẫu v2 cũ lên v3", "Phase 6 – migration v2 → v3", async (note) => {
    await page.goto(base + "/templates-v3");
    await page.getByRole("tab", { name: /Cần nâng cấp/ }).click();
    const row = page.locator(`[data-template-row="${legacy.id}"]`);
    await row.getByRole("button", { name: "Nâng cấp lên v3" }).click();
    const report = page.locator("[data-upgrade-report]");
    await report.waitFor();
    note((await report.innerText()).split("\n").map((x) => x.trim()).filter(Boolean).slice(1, 3).join(" · "));
    await page.getByRole("button", { name: /Nâng cấp & mở trình soạn thảo/ }).click();
    await page.waitForURL(`**/templates-v3/${legacy.id}`);
    for (const name of v2Fields.map((f) => f.name)) await panel.getByText(`[${name}]`, { exact: true }).waitFor();
    await page.waitForFunction(() => !(document.querySelector('[aria-label="Danh sách biến"]')?.textContent ?? "").includes("chưa đặt"));
    await page.getByRole("button", { name: "Kiểm tra" }).click();
    await page.getByText("Không phát hiện vấn đề. Có thể lưu.").waitFor();
    await shot("10-upgraded");
    const versions = await api(`/api/form-templates/${legacy.id}/marker-versions`, { headers: auth });
    assert.deepEqual(versions.map((v) => v.engineVersion), ["v3", "v2"], "bản v2 còn trong lịch sử");
  });

  await step("NT-11", "Biểu mẫu đã nâng cấp điền ra Word đúng như v2", "Không mất dữ liệu khi nâng cấp", async (note) => {
    const detail = await api(`/api/form-templates/${legacy.id}`, { headers: auth });
    const values = { ngay_thang_nam: "2026-11-08", danh_sach: [{ so_tt: "1", ho_va_ten: "Lê Văn Bình" }] };
    const doc = await api(`/api/form-templates/${legacy.id}/marker-generate`, {
      method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ versionId: detail.version.id, values, missingPolicy: "blank" }),
    });
    const res = await fetch(`${API}/api/documents/${doc.generatedDocumentId}/download?format=docx`, { headers: auth });
    const xml = await documentXml(Buffer.from(await res.arrayBuffer()));
    const text = xml.replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, "");
    assert.ok(text.includes("Lê Văn Bình"), "dòng bảng được điền");
    // mau01 shows the date as separate day / month / year markers ("ngày 08 tháng 11 năm 2026")
    const date = text.match(/08\D{1,40}11\D{1,40}2026/);
    assert.ok(date, "ngày/tháng/năm được điền từng phần");
    assert.ok(!xml.includes("{{"), "không còn marker");
    note(`bảng + ngày tách phần: “${date[0].replace(/\s+/g, " ")}”`);
  });

  await step("NT-12", "Màn hình cũ vẫn hoạt động", "Giữ nguyên v1/v2 đến khi nghiệm thu xong", async () => {
    await page.goto(base + "/innovation-rounds?tab=templates");
    await page.waitForLoadState("networkidle");
    await page.goto(`${base}/templates/${templateId}/visual-editor`);
    await lineWith("Họ và tên").waitFor();
  });

  assert.deepEqual(errors, [], `lỗi JS: ${errors.join(" | ")}`);
} finally {
  const pass = results.filter((r) => r.status === "PASS").length;
  const report = { date: new Date().toISOString(), api: API, user: USER.personalId, passed: pass, total: results.length, results };
  await writeFile(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  await writeFile(`${OUT}/report.md`, [`# Kết quả nghiệm thu tự động – Biểu mẫu Word v3`, ``, `Thời điểm: ${report.date} · Backend: ${API} (DB tạm) · Kết quả: **${pass}/${results.length} đạt**`, ``,
    `| Mã | Bước | Yêu cầu | Kết quả | Ghi chú |`, `|---|---|---|---|---|`,
    ...results.map((r) => `| ${r.id} | ${r.title} | ${r.requirement} | ${r.status === "PASS" ? "Đạt" : "**Không đạt**"} | ${r.notes.join("; ").replace(/\|/g, "/")} |`)].join("\n"));
  console.log(`\nV3 ACCEPTANCE: ${pass}/${results.length} PASS → ${OUT}/report.md`);
  await browser?.close();
  await server.close();
  if (pass !== results.length) process.exitCode = 1;
}
