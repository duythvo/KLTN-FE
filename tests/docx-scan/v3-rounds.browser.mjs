// Browser test: the "Cấu hình biểu mẫu" tab of the innovation rounds uses the v3 Word editor.
//  - "Tải lên file Word" / "Tải mẫu mới" open the v3 editor with its "Tạo biểu mẫu" dialog filled in (type, name,
//    audience, round) — the editor starts behind it;
//  - every template shows its engine; v3 → "Cấu hình biến" opens the v3 editor; a template of a removed engine
//    (v1/v2) → "Tạo lại trên v3" (the dialog with the template's name, type, audience and round).
// Run: node tests/docx-scan/v3-rounds.browser.mjs   (BROWSER_CHANNEL=msedge to use the system Edge)
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const tpl = (id, name, templateType, engineVersion, extra = {}) => ({
  id, name, templateType, engineVersion, targetAudience: "Viên chức/Người lao động", originalFileName: `${id}.docx`,
  fieldCount: 4, status: "DRAFT", createdAt: "2026-11-01T08:00:00", isLibraryTemplate: true, innovationRoundId: null, ...extra,
});
const library = [
  tpl("t-v3", "Mẫu 2 - Báo cáo mô tả sáng kiến", "MAU_2", "v3"),
  tpl("t-v2", "Mẫu 3 - Biên bản họp đơn vị", "MAU_3", "v2", { targetAudience: "Đơn vị/Khoa/Viện" }),
  tpl("t-v1", "Mẫu 4 - Tổng hợp đề nghị", "MAU_4", "v1", { targetAudience: "Đơn vị/Khoa/Viện" }),
];
const roundTemplates = [tpl("r-v2", "Mẫu 1 của đợt", "MAU_1", "v2", { innovationRoundId: "r1", isLibraryTemplate: false })];
const rounds = [{ id: "r1", name: "Đợt sáng kiến 2026", innovationRoundStatus: "DRAFT" }];

const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
const log = (...a) => console.log("•", ...a);
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await (await fetch(base + "/tests/fixtures/v3-rounds.html")).text();
  server.middlewares.use("/test-api", (req, res) => {
    const url = new URL(req.url, base);
    const json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ code: 1000, result: o })); };
    if (url.pathname === "/api/innovation-rounds")
      return json({ content: rounds, totalElements: 1, totalPages: 1, hasNext: false, page: 0, size: 100 });
    if (url.pathname === "/api/form-templates/library" || url.pathname === "/api/form-templates/all") return json(library);
    if (url.pathname === "/api/form-templates") return json(url.searchParams.get("innovationRoundId") === "r1" ? roundTemplates : []);
    const detail = library.find((t) => url.pathname === `/api/form-templates/${t.id}`);
    if (detail) return json(detail);
    res.statusCode = 404; res.end("{}");
  });
  server.middlewares.stack.unshift(server.middlewares.stack.pop());

  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // app pages (not the /test-api calls) are served by the fixture
  await page.route((url) => /^\/(innovation-rounds|templates\/)/.test(url.pathname), (route) => route.fulfill({ contentType: "text/html", body: html }));

  // ---- library: the 5 standard templates
  await page.goto(base + "/innovation-rounds");
  const row = (text) => page.locator("div.rounded-xl").filter({ has: page.getByRole("heading", { name: text }) }).last();
  await row("Mẫu 2 - Báo cáo mô tả sáng kiến").waitFor();
  assert.equal(await row("Mẫu 2 - Báo cáo mô tả sáng kiến").locator("[data-engine]").textContent(), "V3");
  await row("Mẫu 2 - Báo cáo mô tả sáng kiến").getByRole("button", { name: "Cấu hình biến", exact: true }).waitFor();
  await row("Mẫu 3 - Biên bản họp đơn vị").getByRole("button", { name: "Tạo lại trên v3", exact: true }).waitFor();
  await row("Mẫu 4 - Tổng hợp đề nghị").getByRole("button", { name: "Tạo lại trên v3", exact: true }).waitFor();
  await page.screenshot({ path: "tests/v3-fixtures/out/rounds-library.png", fullPage: false });
  assert.equal(await page.getByRole("button", { name: /Nâng cấp/ }).count(), 0, "không còn nâng cấp v2");
  log("Danh mục mẫu chuẩn: nhãn V3/V2/V1; v3 → Cấu hình biến, v1/v2 → Tạo lại trên v3");

  // "Tải lên file Word" on a standard template without file: the v3 editor + its dialog, filled in
  await row("Mẫu 5 - Tổng hợp có chấm điểm").getByRole("button", { name: "Tải lên file Word" }).click();
  const dialog = page.locator("[data-create-dialog]");
  await dialog.waitFor();
  assert.equal(new URL(page.url()).pathname, "/templates/new");
  assert.equal(await dialog.getByLabel("Tên biểu mẫu").inputValue(), "Mẫu 5 - Tổng hợp có chấm điểm");
  assert.equal(await dialog.getByLabel("Loại mẫu").inputValue(), "MAU_5");
  assert.equal(await dialog.getByLabel("Đối tượng").inputValue(), "Đơn vị/Khoa/Viện");
  assert.equal(await dialog.getByLabel("Phạm vi").inputValue(), "");
  await page.locator(".kltn-v3-editor").waitFor({ state: "attached" });
  log("Tải lên file Word (Mẫu 5) → trình soạn thảo v3, hộp 'Tạo biểu mẫu' điền sẵn tên/loại/đối tượng, phạm vi Thư viện");

  // v1 → "Tạo lại trên v3": the same dialog with the template's name and audience
  await page.goto(base + "/innovation-rounds");
  await row("Mẫu 4 - Tổng hợp đề nghị").getByRole("button", { name: "Tạo lại trên v3", exact: true }).click();
  await dialog.waitFor();
  assert.equal(await dialog.getByLabel("Tên biểu mẫu").inputValue(), "Mẫu 4 - Tổng hợp đề nghị");
  assert.equal(await dialog.getByLabel("Loại mẫu").inputValue(), "MAU_4");
  log("Mẫu v1 → Tạo lại trên v3: hộp tạo biểu mẫu với tên và loại của mẫu cũ");

  // v2 → "Tạo lại trên v3" as well (its {{markers}} cannot be converted any more)
  await page.goto(base + "/innovation-rounds");
  await row("Mẫu 3 - Biên bản họp đơn vị").getByRole("button", { name: "Tạo lại trên v3", exact: true }).click();
  await dialog.waitFor();
  assert.equal(await dialog.getByLabel("Tên biểu mẫu").inputValue(), "Mẫu 3 - Biên bản họp đơn vị");
  assert.equal(await dialog.getByLabel("Đối tượng").inputValue(), "Đơn vị/Khoa/Viện");
  log("Mẫu v2 → Tạo lại trên v3");

  // ---- a draft round: "Tải mẫu riêng cho đợt này" keeps the round; its v2 template is made again on v3
  await page.goto(base + "/innovation-rounds?round=r1");
  await page.getByRole("heading", { name: "Mẫu 1 của đợt" }).waitFor();
  await page.getByRole("button", { name: "Tải mẫu riêng cho đợt này (.docx)" }).click();
  await dialog.waitFor();
  assert.equal(await dialog.getByLabel("Phạm vi").inputValue(), "r1");
  log("Đợt bản nháp → Tải mẫu riêng cho đợt này: hộp tạo biểu mẫu gắn sẵn đợt");
  await page.goto(base + "/innovation-rounds?round=r1");
  await page.getByRole("button", { name: "Tạo lại trên v3", exact: true }).first().click();
  await dialog.waitFor();
  assert.equal(await dialog.getByLabel("Phạm vi").inputValue(), "r1");
  log("Mẫu v2 của đợt → Tạo lại trên v3 (gắn sẵn đợt)");

  // a template of a removed engine opened directly (old link): a notice, and "Tạo lại trên v3"
  await page.goto(base + "/templates/t-v1/visual-editor");
  const notice = page.locator("[data-legacy-template]");
  await notice.waitFor();
  assert.match(await notice.innerText(), /không còn được hỗ trợ/);
  await notice.getByRole("button", { name: "Tạo lại trên v3" }).click();
  await dialog.waitFor();
  assert.equal(await dialog.getByLabel("Tên biểu mẫu").inputValue(), "Mẫu 4 - Tổng hợp đề nghị");
  log("Mở link cũ của mẫu v1: thông báo định dạng cũ → Tạo lại trên v3");

  assert.deepEqual(errors, []);
  console.log("V3 ROUNDS BROWSER TEST: PASS");
} finally {
  await browser?.close();
  await server.close();
}
