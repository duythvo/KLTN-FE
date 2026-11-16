// Khoa score sheet: the structured evaluation is required and travels with the scores.
// node tests/docx-scan/score-dialog.browser.mjs [screenshotDir]
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const out = process.argv[2];
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || "msedge" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1800 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(`${base}/tests/fixtures/score-dialog.html`);
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Tính mới của giải pháp").waitFor();

  await dialog.getByLabel("Tính mới của giải pháp").fill("36");
  await dialog.getByLabel("Hiệu quả kinh tế").fill("18");
  await dialog.getByLabel("Hiệu quả xã hội").fill("17");
  await dialog.getByText("Áp dụng toàn trường").click();
  await dialog.getByText("Xếp loại: Xuất sắc").waitFor(); // 36 + 35 + 20 = 91
  const save = dialog.getByRole("button", { name: "Lưu phiếu" });
  assert.equal(await save.isDisabled(), true, "evaluation is required before saving");

  await dialog.getByLabel("Ưu điểm *").fill("Giải pháp mới, giảm thời gian xử lý hồ sơ.");
  await dialog.getByLabel("Hạn chế *").fill("Chưa có số liệu đối chứng.");
  assert.equal(await save.isDisabled(), true, "all three evaluation fields are required");
  await dialog.getByLabel("Kiến nghị *").fill("Bổ sung số liệu một học kỳ trước khi nhân rộng.");
  await dialog.getByLabel("Nhận xét tiêu chí").first().fill("Ý tưởng chưa có ở đơn vị khác.");
  if (out) await page.screenshot({ path: `${out}/score-dialog.png`, fullPage: true });
  assert.equal(await save.isDisabled(), false);
  await save.click();

  await page.waitForFunction(() => window.scorePosts.length === 1);
  const [body] = await page.evaluate(() => window.scorePosts);
  assert.equal(body.actualScore, 91);
  assert.equal(body.content.strengths, "Giải pháp mới, giảm thời gian xử lý hồ sơ.");
  assert.equal(body.content.weaknesses, "Chưa có số liệu đối chứng.");
  assert.equal(body.content.recommendations, "Bổ sung số liệu một học kỳ trước khi nhân rộng.");
  assert.equal(body.content.criteriaScores.find(c => c.id === "c1").note, "Ý tưởng chưa có ở đơn vị khác.");
  assert.equal(body.content.criteriaScores.find(c => c.id === "c3").selectedLevelId, "l2");
  assert.deepEqual(errors, []);
  console.log("score dialog browser check passed");
} finally {
  await browser?.close();
  await server.close();
}
