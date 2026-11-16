// Browser test: "Đăng ký sáng kiến" fills the round's Mẫu 1 and Mẫu 2 step by step, submits (2 files generated), and
// the innovation shows one card per file (Xem = PDF in a new tab, Tải PDF, Tải Word). A round without both templates
// blocks the creation. Run: node tests/docx-scan/v3-innovation.browser.mjs   (BROWSER_CHANNEL=msedge)
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const field = (name, label, type, extra = {}) => ({ name, label, type, required: true, confidence: 1, ...extra });
const detail = (id, type, fields) => ({ id, name: `${type === "MAU_1" ? "Mẫu 1 - Đề nghị" : "Mẫu 2 - Báo cáo"}`, engineVersion: "v3", templateType: type, status: "ACTIVE",
  version: { id: `${id}-v`, versionNumber: 1, engineVersion: "v3", fieldsV2Json: fields } });
const templates = {
  t1: detail("t1", "MAU_1", [field("ten_sang_kien", "Tên sáng kiến", "text", { smartType: "innovation_data", userFieldKey: "innovationName" })]),
  t2: detail("t2", "MAU_2", [field("mo_ta", "Mô tả giải pháp", "textarea")]),
};
const listItem = (t) => ({ ...t, fieldCount: 1, version: undefined });
let roundTemplates = [listItem(templates.t1)]; // first: Mẫu 2 missing
const calls = { created: [], generated: [], submitted: [], updated: [] };

const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
const log = (...a) => console.log("•", ...a);
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await (await fetch(base + "/tests/fixtures/v3-innovation.html")).text();
  server.middlewares.use("/test-api", async (req, res) => {
    const url = new URL(req.url, base);
    const p = url.pathname;
    const body = async () => { const c = []; for await (const x of req) c.push(x); return JSON.parse(Buffer.concat(c).toString("utf8") || "{}"); };
    const json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ code: 1000, result: o })); };
    if (p === "/api/innovations/check-active-round") return json({ id: "r1", name: "Đợt sáng kiến 2026" });
    if (p === "/api/innovations/accepting-rounds") return json([{ id: "r1", name: "Đợt sáng kiến 2026" }]);
    if (p === "/api/form-templates" && url.searchParams.get("innovationRoundId") === "r1") return json(roundTemplates);
    if (templates[p.split("/").pop()] && p.startsWith("/api/form-templates/")) return json(templates[p.split("/").pop()]);
    if (p === "/api/innovations" && req.method === "POST") { calls.created.push(await body()); return json({ id: "i1", status: "DRAFT" }); }
    if (p === "/api/documents/generate") { calls.generated.push(await body()); return json(`doc-${calls.generated.length}`); }
    if (p === "/api/innovations/i1" && req.method === "PUT") { calls.updated.push(await body()); return json({ id: "i1", status: "DRAFT" }); }
    if (p === "/api/innovations/i1/submit") { calls.submitted.push("i1"); return json({ id: "i1", status: "SUBMITTED" }); }
    if (p === "/api/documents/innovation/i1") return json([
      { id: "d1", fileName: "Mẫu 1 - Đề nghị.docx", templateId: "t1", templateType: "MAU_1", createdAt: "2026-11-11T08:00:00Z" },
      { id: "d2", fileName: "Mẫu 2 - Báo cáo.docx", templateId: "t2", templateType: "MAU_2", createdAt: "2026-11-11T08:00:00Z" }]);
    if (p === "/api/documents/d1/download") {
      res.setHeader("Content-Type", url.searchParams.get("format") === "pdf" ? "application/pdf" : "application/octet-stream");
      return res.end(url.searchParams.get("format") === "pdf" ? "%PDF-1.4 test" : "docx");
    }
    res.statusCode = 404; res.end("{}");
  });
  server.middlewares.stack.unshift(server.middlewares.stack.pop());

  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await context.route((u) => /^\/innovations/.test(u.pathname), (route) => route.fulfill({ contentType: "text/html", body: html }));

  // 1. a round without Mẫu 2 cannot take innovations
  await page.goto(base + "/innovations/create");
  await page.locator("[data-wizard-blocked]").waitFor();
  assert.match(await page.locator("[data-wizard-blocked]").innerText(), /chưa có biểu mẫu Mẫu 2 được cấu hình/);
  log("Đợt thiếu Mẫu 2: chặn tạo, báo chưa có biểu mẫu được cấu hình");

  // 2. step by step: name → Mẫu 1 (prefilled with the name) → Mẫu 2 → submit
  roundTemplates = [listItem(templates.t1), listItem(templates.t2)];
  await page.reload();
  const next = page.getByRole("button", { name: "Tiếp", exact: true });
  await next.click();
  await page.getByText("Vui lòng nhập tên sáng kiến.").waitFor();
  await page.getByPlaceholder("Nhập tên sáng kiến").fill("Ứng dụng AI chấm bài");
  await next.click();
  await page.getByText("Vui lòng chọn có chấm điểm hoặc không chấm điểm.").waitFor();
  await page.getByRole("radio", { name: "Có chấm điểm", exact: true }).check();
  await page.getByRole("button", { name: "Thêm người ngoài hệ thống" }).click();
  await page.getByLabel("Họ tên đồng tác giả 1").fill("Nguyễn Đồng Tác Giả");
  await next.click();
  assert.equal(await page.getByLabel(/^Tên sáng kiến/).inputValue(), "Ứng dụng AI chấm bài", "Mẫu 1 tự điền tên sáng kiến");
  assert.equal(await page.getByRole("button", { name: /Xem trước bản Word|Tạo & tải Word/ }).filter({ visible: true }).count(), 0, "không có xem trước Word");
  await next.click();
  await page.getByText("Mô tả giải pháp", { exact: false }).first().waitFor();
  await page.getByRole("button", { name: "Nộp hồ sơ" }).click();
  await page.getByRole("alert").filter({ hasText: /Mô tả giải pháp/ }).waitFor();
  assert.equal(calls.created.length, 1, "lưu nháp trước khi điền biểu mẫu");
  assert.equal(calls.submitted.length, 0, "thiếu trường bắt buộc: chưa nộp");
  assert.equal(calls.created[0].isScore, true);
  assert.equal(calls.created[0].coInnovations[0].coInnovatorFullName, "Nguyễn Đồng Tác Giả");
  await page.getByLabel(/^Mô tả giải pháp/).fill("Chấm tự động bài tự luận");
  await page.getByRole("button", { name: "Nộp hồ sơ" }).click();
  await page.waitForURL(/\/innovations\/i1$/);
  assert.deepEqual(calls.created.map((c) => [c.innovationRoundId, c.innovationName]), [["r1", "Ứng dụng AI chấm bài"]]);
  assert.deepEqual(calls.generated.map((g) => [g.formTemplateId, g.templateVersionId, Object.values(g.formData)[0]]),
    [["t1", "t1-v", "Ứng dụng AI chấm bài"], ["t1", "t1-v", "Ứng dụng AI chấm bài"], ["t2", "t2-v", "Chấm tự động bài tự luận"]]);
  assert.deepEqual(calls.submitted, ["i1"]);
  log("3 bước: tên → Mẫu 1 (tự điền tên) → Mẫu 2; kiểm tra bắt buộc; nộp = tạo + sinh 2 file + submit");

  // 3. the innovation: 2 cards; "Xem" opens the PDF in a new tab
  const cards = page.locator("[data-document-card]");
  await cards.nth(1).waitFor();
  assert.deepEqual(await cards.locator("p.font-semibold").allInnerTexts(), ["Mẫu 1 - Đề nghị.docx", "Mẫu 2 - Báo cáo.docx"]);
  const [tab] = await Promise.all([context.waitForEvent("page"), cards.first().getByRole("button", { name: "Xem" }).click()]);
  await tab.waitForURL(/^blob:/);
  const [pdf] = await Promise.all([page.waitForEvent("download"), cards.first().getByRole("button", { name: /Tải file PDF/ }).click()]);
  assert.equal(pdf.suggestedFilename(), "Mẫu 1 - Đề nghị.pdf");
  const [word] = await Promise.all([page.waitForEvent("download"), cards.first().getByRole("button", { name: /Tải file Word/ }).click()]);
  assert.equal(word.suggestedFilename(), "Mẫu 1 - Đề nghị.docx");
  log("Chi tiết: 2 card tên file; Xem mở PDF ở tab mới; Tải PDF / Tải Word");

  assert.deepEqual(errors, []);
  console.log("V3 INNOVATION BROWSER TEST: PASS");
} finally {
  await browser?.close();
  await server.close();
}
