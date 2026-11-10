// Browser test: the v3 editor keeps unsaved work as a draft in the browser (IndexedDB) and offers it back.
// Run: node tests/docx-scan/v3-draft.browser.mjs (uses the system Edge)
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { readFile } from "node:fs/promises";
const source = await readFile("tests/v3-fixtures/source.docx");
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || "msedge" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.setDefaultTimeout(40000);
const log = (...a) => console.log("•", ...a);
try {
  await page.goto(base + "/tests/fixtures/v3-editor.html");
  const d = page.locator("[data-create-dialog]");
  await d.getByLabel("File Word").setInputFiles({ name: "mau.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: source });
  await d.getByRole("button", { name: "Mở trình soạn thảo" }).click();
  await page.locator("[data-pm-start]").filter({ hasText: "Họ và tên" }).first().waitFor();
  await page.waitForTimeout(1500);
  const box = await page.evaluate((text) => {
    const runs = [...document.querySelectorAll(".superdoc-page span")].filter((e) => e.childNodes.length === 1 && e.firstChild.nodeType === 3);
    const el = runs.find((e) => e.textContent.includes(text));
    el.scrollIntoView({ block: "center" });
    const node = el.firstChild, at = node.data.indexOf(text);
    const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + text.length);
    const r = range.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width };
  }, "Họ và tên");
  await page.keyboard.down("Control");
  await page.mouse.move(box.x + 1, box.y); await page.mouse.down();
  await page.mouse.move(box.x + box.w - 1, box.y, { steps: 10 }); await page.mouse.up();
  await page.keyboard.up("Control");
  await page.locator('[data-sdt-tag="kltn:ho_va_ten"]').first().waitFor();
  await page.getByLabel("Tên template").fill("Mẫu nháp thử");
  await page.locator("[data-draft-saved]").waitFor({ timeout: 30000 }); // saved after a 10 s pause
  log("Tự lưu nháp:", await page.locator("[data-draft-saved]").textContent());

  await page.reload();
  const offer = page.locator("[data-draft-offer]");
  await offer.waitFor();
  assert.equal(await page.locator("[data-create-dialog]").count(), 0, "hộp tạo mẫu chờ người dùng chọn bản nháp");
  log("Mở lại trang:", (await offer.locator("p").first().textContent()));
  await offer.getByRole("button", { name: "Khôi phục bản nháp" }).click();
  await page.locator('.superdoc-page [data-sdt-tag="kltn:ho_va_ten"]').first().waitFor();
  assert.equal(await page.getByLabel("Tên template").inputValue(), "Mẫu nháp thử");
  await page.getByRole("list", { name: "Danh sách biến" }).getByText("[ho_va_ten]", { exact: true }).waitFor();
  log("Khôi phục: tên, biến [ho_va_ten] và văn bản đều trở lại");

  await page.reload();
  await offer.waitFor();
  await offer.getByRole("button", { name: "Bỏ bản nháp" }).click();
  await page.locator("[data-create-dialog]").waitFor();
  await page.reload();
  await page.locator("[data-create-dialog]").waitFor();
  assert.equal(await offer.count(), 0);
  log("Bỏ bản nháp: lần sau mở thẳng hộp tạo mẫu");
  console.log("DRAFT PROBE: PASS");
} finally { await browser.close(); await server.close(); }
