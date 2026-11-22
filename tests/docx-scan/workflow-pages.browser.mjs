// Renders the workflow pages (proxy entry, unit dossier, innovation) with a mocked API and checks the shared
// stepper / task list / history layout: node tests/docx-scan/workflow-pages.browser.mjs [screenshotDir]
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
  for (const [name, tasks] of [["proxy", true], ["unit", true], ["innovation", false], ["staff", false], ["workflow", false]]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on("pageerror", e => errors.push(`${name}: ${e.message}`));
    page.on("console", m => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(`${name}: ${m.text()}`));
    await page.goto(`${base}/tests/fixtures/workflow-pages.html?page=${name}`);
    if (name === "staff") {
      await page.getByRole("button", { name: "Xem" }).first().click();
      await page.getByRole("dialog").getByText("Điều kiện danh hiệu").waitFor();
    }
    if (tasks) await page.getByRole("heading", { name: "Việc cần làm" }).waitFor();
    if (name === "workflow") await page.getByText("Việc cần làm trong giai đoạn").waitFor();
    if (!["proxy", "workflow"].includes(name)) await page.getByRole("heading", { name: "Lịch sử hồ sơ" }).waitFor();
    if (!["proxy", "workflow"].includes(name)) assert.ok(await page.getByLabel("Tiến trình hồ sơ").count() === 1, `${name}: stepper shown`);
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(scroll <= 1, `no horizontal page scroll (${name}: ${scroll}px)`);
    if (out) await page.screenshot({ path: `${out}/wf-${name}.png` });
    await page.close();
  }
  // Page header must wrap its actions instead of squeezing the title (long period name): sweep widths 600–1600px.
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${base}/tests/fixtures/workflow-pages.html?page=unit&admin`);
    const h1 = page.getByRole("heading", { level: 1 });
    await h1.waitFor();
    // Font independent: the title block may never be narrower than the title's one-line width unless the header is.
    for (let width = 600; width <= 1600; width += 5) {
      await page.setViewportSize({ width, height: 900 });
      const m = await h1.evaluate(el => {
        const probe = el.cloneNode(true);
        probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;width:auto";
        document.body.appendChild(probe);
        const natural = probe.getBoundingClientRect().width;
        probe.remove();
        const header = el.closest("h1").parentElement.parentElement.parentElement.getBoundingClientRect().width;
        const lines = Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
        return { natural, header, lines };
      });
      if (m.natural < m.header) assert.equal(m.lines, 1, `title squeezed onto ${m.lines} lines at ${width}px`);
      const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(scroll <= 1, `no horizontal scroll at ${width}px`);
    }
    await page.setViewportSize({ width: 390, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1, "no horizontal scroll on phone");
    if (out) await page.screenshot({ path: `${out}/header-390.png` });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("workflow pages browser check passed");
} finally {
  await browser?.close();
  await server.close();
}
