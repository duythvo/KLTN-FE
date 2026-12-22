// Kéo khung chữ ký trên mẫu thật (mau04): khung phải tới đúng chỗ thả, chữ phải dạt ra quanh khung,
// và trang vẫn cuộn lên/xuống được sau khi kéo. API giả như v3-editor.browser.mjs.
// Run: BROWSER_CHANNEL=msedge node tests/docx-scan/v3-picture-drag.browser.mjs   (VW=1366 VH=768: màn hình hẹp, trang khổ ngang tràn khung)
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { assertOpensInWord } from "../acceptance/wordCheck.mjs";

const SRC = process.env.DOCX || "tests/v3-fixtures/mau04.docx";
const OUT = "tests/v3-fixtures/out";
await mkdir(OUT, { recursive: true });
const source = await readFile(SRC);
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
const log = (...a) => console.log("•", ...a);
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  let compiled = null;
  server.middlewares.use("/test-api", async (req, res) => {
    const url = new URL(req.url, base);
    if (url.pathname === "/api/form-templates/marker" && req.method === "POST") {
      const c = []; for await (const x of req) c.push(x);
      const form = await new Request(url, { method: "POST", headers: req.headers, body: Buffer.concat(c) }).formData();
      compiled = Buffer.from(await form.get("compiled").arrayBuffer());
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ code: 1000, result: { id: "t1", name: "x", engineVersion: "v3", status: "DRAFT", fields: [], version: { id: "v1", versionNumber: 1, engineVersion: "v3", schemaVersion: 2, fieldsV2Json: [] } } }));
    }
    for await (const _ of req);
    res.setHeader("Content-Type", "application/json");
    if (url.pathname === "/api/form-templates/v3/analyze")
      return res.end(JSON.stringify({ code: 1000, result: { tables: [], problems: [] } }));
    if (url.pathname.includes("innovation-rounds")) return res.end(JSON.stringify({ code: 1000, result: { content: [], totalElements: 0 } }));
    res.statusCode = 404;
    res.end("{}");
  });
  server.middlewares.stack.unshift(server.middlewares.stack.pop());

  browser = await chromium.launch({ headless: !process.env.HEADED, channel: process.env.BROWSER_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: Number(process.env.VW || 1600), height: Number(process.env.VH || 1000) } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // độ rộng cột cấu hình đã ghi nhớ từ màn hình lớn (vd. 892px) không được ép vùng văn bản khi mở ở màn hình nhỏ
  if (process.env.PANEL_W) await page.addInitScript((w) => localStorage.setItem("kltn.v3.panel-w", w), process.env.PANEL_W);
  await page.goto(base + "/tests/fixtures/v3-editor-layout.html");
  const dialog = page.locator("[data-create-dialog]");
  await dialog.getByLabel("File Word").setInputFiles({ name: "mau04.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: source });
  await dialog.getByPlaceholder("Nhập tên biểu mẫu").fill("Mẫu 4 thử kéo");
  await dialog.getByRole("button", { name: "Soạn mẫu" }).click();
  await page.locator(".superdoc-page").first().waitFor();
  await page.waitForTimeout(2000);
  const idle = async () => {
    await page.waitForTimeout(250);
    await page.waitForFunction(() => ![...document.querySelectorAll("[role=status]")].some((e) => /^Đang/.test(e.textContent ?? "")), null, { timeout: 60000 });
  };
  /** Lăn chuột xuống hết rồi lên hết tại một điểm; trả về scrollTop của <main> và vùng văn bản sau mỗi chiều. */
  const wheelRoundTrip = async (x, y) => {
    const read = () => page.evaluate(() => ({
      main: Math.round(document.querySelector("[data-app-main]").scrollTop),
      area: Math.round(document.querySelector(".kltn-v3-editor .superdoc-toolbar-container").closest(".overflow-auto").scrollTop),
    }));
    await page.mouse.move(x, y);
    if (process.env.CLICK_FIRST) { await page.mouse.click(x, y); await page.waitForTimeout(300); }
    for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(60); }
    await page.waitForTimeout(600);
    const down = await read();
    for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, -400); await page.waitForTimeout(60); }
    await page.waitForTimeout(600);
    return { down, up: await read() };
  };
  const scrollCheck = async (label) => {
    const area = await page.locator(".kltn-v3-editor section").first().boundingBox();
    const panel = await page.locator(".kltn-v3-editor aside, .kltn-v3-editor > section").last().boundingBox();
    const doc = await wheelRoundTrip(area.x + area.width / 2, area.y + Math.min(area.height - 20, 400));
    const side = await wheelRoundTrip(panel.x + panel.width / 2, panel.y + Math.min(panel.height - 20, 400));
    log("cuộn", label, JSON.stringify({ doc, side }));
    return { label, doc, side, ok: doc.down.main > 0 && doc.up.main === 0 && doc.up.area === 0 && side.up.main === 0 };
  };
  const textBox = (text) => page.evaluate((text) => {
    const el = [...document.querySelectorAll(".superdoc-text-run")].find((e) => e.textContent.includes(text));
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }, text);

  // chèn ô chữ ký ngay sau "(Ký, ghi rõ họ tên)" của TRƯỞNG ĐƠN VỊ (dòng cuối)
  const ky = await textBox("ghi rõ họ tên");
  assert.ok(ky, "có dòng (Ký, ghi rõ họ tên)");
  await page.mouse.click(ky.x + ky.w - 1, ky.y + ky.h / 2);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Chèn", exact: true }).click();
  await page.getByRole("menuitem", { name: "Ô chữ ký" }).click();
  await idle();
  const frame = page.locator('.superdoc-page img[alt$="[chu_ky]"]');
  await frame.waitFor();
  await page.waitForTimeout(800);

  const state = () => page.evaluate(() => {
    const img = document.querySelector('.superdoc-page img[alt$="[chu_ky]"]');
    const r = img.getBoundingClientRect();
    // dòng chữ nào đè lên khung (chữ không dạt ra)
    const overlap = [];
    const walker = document.createTreeWalker(document.querySelector(".superdoc-page").parentElement, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      // chữ trong ô bảng không dạt quanh khung nổi (Word cũng vậy): chỉ xét chữ thường
      if (!n.data.trim() || n.parentElement.closest(".superdoc-structured-content-inline__label, .superdoc-toolbar-container, .superdoc-table-fragment")) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const q of range.getClientRects())
        if (q.width > 1 && q.right > r.left + 2 && q.left < r.right - 2 && q.bottom > r.top + 2 && q.top < r.bottom - 2) { overlap.push(n.data.trim().slice(0, 30)); break; }
    }
    const pages = [...document.querySelectorAll(".superdoc-page")].map((p) => p.getBoundingClientRect().top);
    return { x: Math.round(r.left), y: Math.round(r.top), page: pages.filter((t) => t <= r.top).length, overlap };
  });

  const widths = await page.evaluate(() => ({
    doc: Math.round(document.querySelector(".kltn-v3-editor > section").getBoundingClientRect().width),
    panel: Math.round(document.querySelector(".kltn-v3-editor aside").getBoundingClientRect().width),
  }));
  log("độ rộng vùng văn bản / cột cấu hình", JSON.stringify(widths));
  assert.ok(widths.doc >= widths.panel - 16, `cột cấu hình không chiếm quá nửa: ${JSON.stringify(widths)}`);
  // scrollWithin chỉ cuộn vùng văn bản, kể cả khi tài liệu vừa khung (vùng đó không cuộn được) mà <main> thì cuộn được
  const within = await page.evaluate(async () => {
    const { scrollWithin } = await import("/src/features/templateEditorV3/scrollWithin.ts");
    const main = document.querySelector("[data-app-main]");
    main.style.scrollBehavior = "auto";
    main.scrollTop = 0;
    const el = [...document.querySelectorAll(".superdoc-text-run")].find((e) => e.textContent.includes("ghi rõ họ tên"));
    const r = el.getBoundingClientRect();
    const visible = r.top >= 0 && r.bottom <= window.innerHeight;
    scrollWithin(el);
    await new Promise((x) => setTimeout(x, 100));
    return { visible, main: main.scrollTop, mainMax: main.scrollHeight - main.clientHeight };
  });
  log("scrollWithin trên dòng đang hiện", JSON.stringify(within));
  if (within.visible) assert.equal(within.main, 0, `scrollWithin không được cuộn <main>: ${JSON.stringify(within)}`);
  const scrolls = [await scrollCheck("lúc mở")];
  // đổi một biến chữ thành chữ ký (đường đi có scrollIntoView), rồi lăn chuột lên xuống
  if (process.env.CONVERT) {
    const sw = await page.evaluate((text) => {
      const el = [...document.querySelectorAll(".superdoc-text-run")].find((e) => !e.closest("[data-sdt-tag]") && e.textContent.includes(text));
      el.scrollIntoView({ block: "center" });
      const node = el.firstChild, at = node.data.indexOf(text);
      const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + text.length);
      const r = range.getBoundingClientRect();
      return { x: r.left, y: r.top + r.height / 2, w: r.width };
    }, process.env.CONVERT);
    await page.keyboard.down("Shift");
    await page.mouse.move(sw.x + 1, sw.y); await page.mouse.down();
    await page.mouse.move(sw.x + sw.w - 1, sw.y, { steps: 10 }); await page.mouse.up();
    await page.keyboard.up("Shift");
    await idle();
    await page.evaluate(() => { document.querySelector("[data-app-main]").scrollTop = 0; }); // test tự cuộn khi quét chữ
    await page.waitForTimeout(400);
    await page.locator("[data-field-editor]").getByLabel("Loại field").selectOption("signature");
    await idle();
    await page.waitForTimeout(800);
    log("sau khi đổi sang chữ ký", JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("*")].filter((e) => e.scrollTop > 0 || e.scrollLeft > 0).map((e) => `${e.tagName}.${String(e.className).slice(0, 50)} top=${e.scrollTop} ovf=${getComputedStyle(e).overflowY}`))));
    const mainTop = await page.evaluate(() => document.querySelector("[data-app-main]").scrollTop);
    assert.equal(mainTop, 0, "đổi biến thành chữ ký không được cuộn cả trang (chỉ cuộn vùng văn bản)");
    scrolls.push(await scrollCheck("sau khi đổi sang chữ ký"));
  }
  const results = [];
  const drag = async (dx, dy, label) => {
    await frame.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const s0 = await state();
    const b = await frame.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 20 });
    await page.mouse.up();
    await idle();
    await page.waitForTimeout(800);
    const s1 = await state();
    if (process.env.DEBUG) log("  toast:", JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("[data-sonner-toast]")].map((t) => t.textContent.slice(0, 120)))));
    const err = { x: s1.x - s0.x - dx, y: s1.y - s0.y - dy };
    const inside = await page.evaluate(() => {
      const img = document.querySelector('.superdoc-page img[alt$="[chu_ky]"]').getBoundingClientRect();
      const p = img && [...document.querySelectorAll(".superdoc-page")].map((e) => e.getBoundingClientRect()).find((b) => img.top >= b.top - 1 && img.top <= b.bottom);
      return !!p && img.left >= p.left - 1 && img.right <= p.right + 1 && img.bottom <= p.bottom + 1;
    });
    const ok = inside && s1.overlap.length === 0 && (label.startsWith("ra-ngoai") || (Math.abs(err.x) < 4 && Math.abs(err.y) < 4));
    results.push({ label, dx, dy, err, overlap: s1.overlap, ok });
    log(label, ok ? "OK" : "SAI", JSON.stringify({ s0, s1, err }));
    await page.screenshot({ path: `${OUT}/drag-${label}.png` });
  };
  // khung "Cùng dòng với chữ" (như ô chữ ký mẫu tự đổi khi mở): kéo lên đè dòng chữ phía trên
  await page.locator("[data-field-editor]").getByRole("radio", { name: "Cùng dòng với chữ" }).click();
  await idle();
  await page.waitForFunction(() => document.querySelector('[data-wrap-picker="picture"]')?.getAttribute("data-value") === "Inline");
  await page.waitForTimeout(600);
  await drag(0, -50, "cung-dong-len-50");
  await drag(720, 0, "phai-720");
  await drag(0, -45, "len-45");
  await drag(0, -120, "len-qua-dong-120");
  await drag(0, 160, "xuong-160");
  await drag(-300, -260, "cheo-len-bang");
  await drag(300, 200, "cheo-ve-cuoi");
  await drag(-900, 0, "ra-ngoai-le-trai");

  scrolls.push(await scrollCheck("sau khi kéo"));
  // file Word sau khi kéo (khung đã đổi chỗ neo) phải mở được bằng MS Word thật
  await page.getByRole("button", { name: "Lưu mẫu" }).click();
  for (let i = 0; i < 100 && !compiled; i++) await page.waitForTimeout(200);
  assert.ok(compiled, "đã lưu mẫu");
  await writeFile(`${OUT}/picture-drag.docx`, compiled);
  if (!process.env.SKIP_WORD) {
    assertOpensInWord(`${OUT}/picture-drag.docx`);
    log("Lưu mẫu sau khi kéo: file mở được bằng MS Word");
  } else log("Lưu mẫu sau khi kéo (bỏ qua kiểm tra MS Word)");
  assert.deepEqual(errors, [], "không có lỗi JS");
  assert.ok(scrolls.every((r) => r.ok), `cuộn lên không được: ${JSON.stringify(scrolls)}`);
  const bad = results.filter((r) => !r.ok);
  assert.equal(bad.length, 0, `kéo khung sai: ${JSON.stringify(bad)}`);
  console.log("V3 PICTURE DRAG: PASS");
} finally {
  await browser?.close();
  await server.close();
}
