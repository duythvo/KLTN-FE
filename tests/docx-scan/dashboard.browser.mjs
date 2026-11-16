// Renders the dashboard fixture (full, empty, mobile), checks it renders without errors,
// and optionally saves screenshots: node tests/docx-scan/dashboard.browser.mjs <outDir>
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
  for (const [name, query, width, height] of [["full", "", 1440, 1400], ["empty", "?empty", 1440, 1000], ["mobile", "", 390, 2600]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", e => errors.push(`${name}: ${e.message}`));
    page.on("console", m => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(`${name}: ${m.text()}`));
    page.on("response", r => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errors.push(`${name}: ${r.status()} ${r.url()}`));
    await page.goto(`${base}/tests/fixtures/dashboard.html${query}`);
    await page.getByRole("heading", { level: 1 }).waitFor();
    if (name === "full" && out) { await page.waitForTimeout(300); await page.screenshot({ path: `${out}/dash-anim-mid.png` }); }
    await page.waitForTimeout(2500);
    if (name === "empty") {
      await page.getByText("Chưa có hồ sơ nộp trong 12 tháng gần đây.").waitFor();
      await page.getByText("Chưa có dữ liệu đánh giá theo khoa.").waitFor();
    } else {
      await page.getByText("Hồ sơ nộp theo tháng").waitFor();
      assert.equal(await page.getByText("94", { exact: true }).count() > 0, true, "submitted KPI counted up to 94");
      assert.ok(await page.locator(".recharts-area-curve").count() >= 1, "monthly area chart drawn");
      assert.ok(await page.locator(".recharts-bar-rectangle").count() >= 15, "faculty stacked bars drawn");
      const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(scroll <= 1, `no horizontal page scroll (${name}: ${scroll}px)`);
    }
    if (out) await page.screenshot({ path: `${out}/dash-${name}.png` });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("dashboard browser check passed");
} finally {
  await browser?.close();
  await server.close();
}
