// Renders the dossier status fixture (desktop + mobile), fails on errors or horizontal scroll,
// optionally saves screenshots: node tests/docx-scan/dossier-status.browser.mjs <outDir>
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
  const errors = [];
  for (const [name, width] of [["desktop", 1280], ["mobile", 390]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.on("pageerror", e => errors.push(`${name}: ${e.message}`));
    page.on("console", m => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(`${name}: ${m.text()}`));
    await page.goto(`${base}/tests/fixtures/dossier-status.html`);
    await page.getByText("Hoàn thành kê khai, sau đó ký và nộp").waitFor();
    await page.getByText("Hồ sơ bị trả về để sửa").waitFor();
    assert.ok(await page.getByText("Chờ đủ dữ liệu").count() >= 2, "pending title badges shown");
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(scroll <= 1, `no horizontal page scroll (${name}: ${scroll}px)`);
    if (out) await page.screenshot({ path: `${out}/dossier-${name}.png`, fullPage: true });
    await page.close();
  }
  // Full page: two-column layout with task list and history tree.
  for (const [name, query, width] of [["page-draft", "", 1440], ["page-submitted", "?submitted", 1440], ["page-mobile", "", 390]]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    page.on("pageerror", e => errors.push(`${name}: ${e.message}`));
    page.on("console", m => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(`${name}: ${m.text()}`));
    await page.goto(`${base}/tests/fixtures/dossier-page.html${query}`);
    await page.getByRole("heading", { name: "Lịch sử hồ sơ" }).waitFor();
    if (!query) {
      await page.getByRole("heading", { name: "Việc cần làm" }).waitFor();
      assert.equal(await page.getByText("Làm tiếp theo").count(), 1, "exactly one next task");
    }
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(scroll <= 1, `no horizontal page scroll (${name}: ${scroll}px)`);
    if (out) await page.screenshot({ path: `${out}/dossier-${name}.png`, fullPage: true });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("dossier status browser check passed");
} finally {
  await browser?.close();
  await server.close();
}
