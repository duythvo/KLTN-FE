// End-to-end browser test of the engine v3 editor (SuperDoc) with a mocked API.
// Backend responses for table analysis/scan are real KLTN-BE outputs (tests/v3-fixtures, see SdtCrossCheckTest).
// Output (metadata.json, compiled.docx) is written to tests/v3-fixtures/out for the backend cross-check.
// Run: node tests/docx-scan/v3-editor.browser.mjs   (BROWSER_CHANNEL=msedge to use the system Edge)
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { assertOpensInWord } from "../acceptance/wordCheck.mjs";

const FIX = "tests/v3-fixtures";
const OUT = `${FIX}/out`;
await mkdir(OUT, { recursive: true });
const source = await readFile(`${FIX}/source.docx`);
const tableApplied = await readFile(`${FIX}/table-applied.docx`);
const analysis = JSON.parse(await readFile(`${FIX}/analysis.json`, "utf8"));

// Floating text boxes are built by the real backend class (KLTN-BE must be compiled: mvn compile).
const BE_CLASSES = process.env.KLTN_BE_CLASSES || "../KLTN-BE/target/classes";
const floatViaBackend = async (docx, spec) => {
  await writeFile(`${OUT}/float-in.docx`, docx);
  const v = (x) => (x === undefined || x === null ? "-" : String(x));
  execFileSync("java", ["-cp", BE_CLASSES, `${FIX}/FloatCli.java`, `${OUT}/float-in.docx`, `${OUT}/float-out.docx`,
    spec.key, v(spec.controlId), v(spec.mode), v(spec.wrap), v(spec.widthPt), v(spec.heightPt), v(spec.offsetXPt), v(spec.offsetYPt)], { stdio: "inherit" });
  return readFile(`${OUT}/float-out.docx`);
};
let floatSpec = null;
let scanned = false;
let metadata = null;
let compiled = null;
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
const log = (...a) => console.log("•", ...a);
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await (await fetch(base + "/tests/fixtures/v3-editor.html")).text();
  const detail = () => ({
    id: "v3-test", name: metadata.name, engineVersion: "v3", originalFileName: "mau.docx", status: "DRAFT", fields: [],
    templateType: metadata.templateType, targetAudience: metadata.targetAudience,
    version: { id: "ver-1", versionNumber: 1, engineVersion: "v3", schemaVersion: 2, fieldsV2Json: metadata.fields },
  });
  server.middlewares.use("/test-api", async (req, res, next) => {
    try {
      const url = new URL(req.url, base);
      const body = async () => { const c = []; for await (const x of req) c.push(x); return new Request(url, { method: "POST", headers: req.headers, body: Buffer.concat(c) }).formData(); };
      const json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ code: 1000, result: o })); };
      if (url.pathname === "/api/form-templates/v3/analyze") {
        await body();
        const copy = structuredClone(analysis);
        if (scanned) copy.tables[1].scanned = true;
        return json(copy);
      }
      if (url.pathname === "/api/form-templates/v3/tables/1/apply") {
        const form = await body();
        const spec = JSON.parse(await form.get("spec").text());
        assert.equal(spec.tableKey, "bang_2");
        assert.deepEqual(spec.columns.map((c) => c.key), ["stt", "ho_va_ten", "nam_sinh", "que_quan"]);
        scanned = true;
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        return res.end(tableApplied);
      }
      if (url.pathname === "/api/form-templates/v3/floating") {
        const form = await body();
        floatSpec = JSON.parse(await form.get("spec").text());
        const out = await floatViaBackend(Buffer.from(await form.get("file").arrayBuffer()), floatSpec);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        return res.end(out);
      }
      if (url.pathname === "/api/form-templates/marker" && req.method === "POST") {
        const form = await body();
        metadata = JSON.parse(await form.get("metadata").text());
        compiled = Buffer.from(await form.get("compiled").arrayBuffer());
        assert.ok(source.equals(Buffer.from(await form.get("original").arrayBuffer())), "file gốc phải giữ nguyên byte");
        await writeFile(`${OUT}/metadata.json`, JSON.stringify(metadata, null, 2));
        await writeFile(`${OUT}/compiled.docx`, compiled);
        return json(detail());
      }
      if (url.pathname.endsWith("/original")) return res.end(source);
      if (url.pathname.endsWith("/compiled")) return res.end(compiled);
      if (url.pathname.endsWith("/marker-versions")) return json([]);
      if (url.pathname === "/api/form-templates/v3-test") return json(detail());
      res.statusCode = 404; res.end("{}");
    } catch (e) { next(e); }
  });
  server.middlewares.stack.unshift(server.middlewares.stack.pop());

  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (["warning", "error"].includes(m.type()) && !m.text().includes("SuperDoc")) console.log("  [console]", m.type(), m.text().slice(0, 300)); });
  await page.route("**/templates/*/visual-editor", (route) => route.fulfill({ contentType: "text/html", body: html }));

  await page.goto(base + "/tests/fixtures/v3-editor.html");
  await page.locator('input[type="file"]').setInputFiles({ name: "mau.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: source });
  /** Visible text of the line holding `selector` (hidden alias labels removed). */
  const visibleLine = (selector) => page.locator(selector).first().evaluate((e) => {
    const line = e.closest(".superdoc-line")?.cloneNode(true);
    line?.querySelectorAll(".superdoc-structured-content-inline__label").forEach((l) => l.remove());
    return line?.textContent ?? "";
  });
  const lineWith = (text) => page.locator("[data-pm-start]").filter({ hasText: text }).first();
  /** Scrolls the line into view first: a stale off-screen box can land the click on the toolbar. */
  const boxOf = async (text) => { const l = lineWith(text); await l.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); return l.boundingBox(); };
  await lineWith("Họ và tên").waitFor();
  await page.waitForTimeout(1500);
  log("SuperDoc đã hiển thị tài liệu");

  // 1. Table scan (first, because the mocked apply returns a scan of the pristine source)
  await page.getByRole("button", { name: "Quét bảng" }).click();
  await page.getByText("Bảng dữ liệu (1)").waitFor();
  await page.getByText("1 bảng không có viền ngoài đầy đủ").waitFor();
  await page.getByRole("button", { name: "Tạo biến cho bảng này" }).click();
  await page.locator("aside").getByText("[bang_2]").waitFor();
  await lineWith("Họ và tên").waitFor();
  await page.waitForTimeout(1500);
  assert.ok(await page.locator('[data-sdt-tag="kltn:bang_2.ho_va_ten"]').count() > 0, "ô cột ho_va_ten được vẽ trong bảng");
  log("Quét bảng: bang_2 với 4 cột");

  // 2. Sweep "Họ và tên" in the body paragraph → variable
  const sweep = async (text, chars) => {
    const box = await page.evaluate(({ text, chars }) => {
      const runs = [...document.querySelectorAll(".superdoc-text-run")].filter((e) => !e.closest("[data-sdt-tag]"));
      const el = runs.find((e) => e.textContent.startsWith(text));
      const node = el.firstChild;
      const range = document.createRange();
      range.setStart(node, 0); range.setEnd(node, chars);
      const r = range.getBoundingClientRect();
      return { x: r.left, y: r.top + r.height / 2, w: r.width };
    }, { text, chars });
    await page.mouse.move(box.x + 1, box.y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w - 1, box.y, { steps: 10 });
    await page.mouse.up();
    await page.locator("[data-sweep-panel]").waitFor();
  };
  await sweep("Họ và tên", "Họ và tên".length);
  assert.equal(await page.locator("[data-sweep-panel] input").nth(1).inputValue(), "ho_va_ten");
  // "Họ và tên" is recognised as a smart field: prefilled from the user's profile
  assert.equal(await page.locator("[data-sweep-panel]").getByLabel("Loại field").inputValue(), "smart:user_data");
  assert.equal(await page.locator("[data-sweep-panel]").getByLabel("Thông tin lấy tự động").inputValue(), "fullName");
  await page.locator("[data-sweep-panel]").getByRole("button", { name: /^Tạo biến/ }).click();
  await page.locator("aside").getByText("[ho_va_ten]").waitFor();
  const badge = page.locator('[data-sdt-tag="kltn:ho_va_ten"]').first();
  await badge.waitFor();
  const bg = await badge.evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.equal(bg, "rgb(255, 228, 230)", "badge trường thông minh (dữ liệu người dùng) màu hồng");
  const hoTenLine = await visibleLine('[data-sdt-tag="kltn:ho_va_ten"]');
  assert.ok(hoTenLine.startsWith("Họ và tên: [ho_va_ten]"), `biến phải đứng sau dấu hai chấm: ${hoTenLine}`);
  log("Quét chuột 'Họ và tên' → [ho_va_ten], tự nhận nguồn Dữ liệu người dùng · Họ và tên");

  await sweep("Chức vụ, chức danh", "Chức vụ, chức danh".length);
  await page.locator("[data-sweep-panel]").getByRole("button", { name: /^Tạo biến/ }).click();
  await page.locator("aside").getByText("[chuc_vu_chuc_danh]").waitFor();
  const chucVuLine = await visibleLine('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]');
  assert.ok(chucVuLine.includes(": [chuc_vu_chuc_danh]") && !chucVuLine.includes("....."), `biến thay dòng chấm: ${chucVuLine}`);
  log("Quét 'Chức vụ, chức danh' → [chuc_vu_chuc_danh] thay dòng chấm");
  // clicking a badge in the page opens it in the right-hand column
  await page.locator('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]').first().click();
  await page.locator("[data-field-editor]").waitFor();
  assert.equal(await page.locator("[data-field-editor]").getByLabel("Nhãn trên form").inputValue(), "Chức vụ, chức danh");
  assert.equal(await page.locator("[data-field-editor]").getByLabel("Loại field").inputValue(), "text");
  log("Bấm vào badge trong trang → cột phải mở 'Chỉnh sửa biến'");

  // 3. Move [chuc_vu_chuc_danh] to the "Đơn vị công tác" line
  await page.locator("aside").getByText("[chuc_vu_chuc_danh]").click();
  await page.getByRole("button", { name: "Di chuyển" }).click();
  const target = await boxOf("Đơn vị công tác");
  await page.mouse.click(target.x + 4, target.y + target.height / 2);
  await page.getByRole("button", { name: "Đặt tại đây" }).click();
  await page.getByRole("button", { name: "Đặt tại đây" }).waitFor({ state: "detached" });
  await page.waitForTimeout(800);
  const movedLine = await visibleLine('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]');
  assert.ok(movedLine.includes("Đơn vị công tác"), `biến phải nằm trên dòng 'Đơn vị công tác', thực tế: ${movedLine}`);
  log("Di chuyển biến sang dòng khác");

  // 3b. [ho_va_ten] → floating text box, then drag it freely
  if (existsSync(BE_CLASSES)) {
    await page.locator("aside").getByText("[ho_va_ten]").click();
    /** Box relative to its page (the editor reloads and scrolls back to the top after a backend transform). */
    const onPage = (locator) => locator.first().evaluate((e) => {
      const r = e.getBoundingClientRect(), p = e.closest(".superdoc-page").getBoundingClientRect();
      return { x: r.left - p.left, y: r.top - p.top };
    });
    const inlineBox = await onPage(page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:ho_va_ten"]'));
    await page.locator("[data-text-wrap]").selectOption("Square");
    const shape = page.locator(".superdoc-textbox-shape").filter({ has: page.locator('[data-sdt-tag="kltn:ho_va_ten"]') });
    await shape.waitFor();
    assert.equal(floatSpec.mode, "floating");
    assert.ok(floatSpec.offsetXPt > 30, `ô nổi mở tại vị trí cũ của biến (x=${floatSpec.offsetXPt}pt)`);
    await page.waitForTimeout(1200);
    const placedAt = await onPage(page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:ho_va_ten"]'));
    assert.ok(Math.abs(placedAt.x - inlineBox.x) < 12 && Math.abs(placedAt.y - inlineBox.y) < 12, `ô nổi mở đúng chỗ cũ: ${JSON.stringify({ placedAt, inlineBox })}`);
    await shape.scrollIntoViewIfNeeded();
    const before = await shape.boundingBox();
    assert.equal(await page.locator("[data-text-wrap]").inputValue(), "Square");
    await page.mouse.move(before.x + 3, before.y + 3);
    await page.mouse.down();
    await page.mouse.move(before.x + 123, before.y + 43, { steps: 15 });
    await page.mouse.up();
    await page.waitForTimeout(800);
    const after = await shape.boundingBox();
    assert.ok(Math.abs(after.x - before.x - 120) < 6 && Math.abs(after.y - before.y - 40) < 6, `kéo ô nổi: ${JSON.stringify({ before, after })}`);
    log("Biến [ho_va_ten] thành ô nổi (wrap vuông) và kéo tự do");
  } else {
    log(`BỎ QUA ô nổi: chưa có ${BE_CLASSES} (chạy mvn compile trong KLTN-BE)`);
  }

  // 4. Signature frame at the caret (end of "Họ và tên" line)
  const sigLine = await boxOf("I. KẾT QUẢ");
  await page.mouse.click(sigLine.x + 2, sigLine.y + sigLine.height / 2);
  await page.getByRole("button", { name: "Ô chữ ký" }).click();
  await page.locator("aside code").getByText("[chu_ky]", { exact: true }).waitFor();
  assert.equal(await page.locator("aside code").getByText("[chu_ky]", { exact: true }).count(), 1, "ô chữ ký chỉ có một biến");
  await page.waitForTimeout(800);
  await page.getByLabel("Bố cục với chữ").selectOption("TopAndBottom");
  await page.waitForTimeout(800);
  log("Chèn ô chữ ký nổi, đổi wrap TopAndBottom");

  // 5. Word-like editing: Enter + typing
  const line = await boxOf("Mẫu số 01");
  await page.mouse.click(line.x + line.width - 2, line.y + line.height / 2);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Dòng thêm bằng bàn phím");
  await lineWith("Dòng thêm bằng bàn phím").waitFor();
  assert.equal((await lineWith("Dòng thêm bằng bàn phím").textContent()).trim(), "Dòng thêm bằng bàn phím", "Enter tạo dòng mới riêng");
  log("Enter + gõ chữ trực tiếp");
  await page.screenshot({ path: `${OUT}/editor.png` });

  // 6. Save
  await page.getByRole("button", { name: "Lưu mẫu" }).click();
  // saved → back to the page the editor came from (no history here: the template list of the rounds page)
  await page.waitForURL("**/innovation-rounds?tab=templates");
  assert.equal(metadata.engineVersion, "v3");
  assert.equal(metadata.schemaVersion, 2);
  const names = metadata.fields.map((f) => f.name).sort();
  assert.deepEqual(names, ["bang_2", "chu_ky", "chuc_vu_chuc_danh", "ho_va_ten"]);
  assert.deepEqual(metadata.fields.find((f) => f.name === "bang_2").columns.map((c) => c.name), ["stt", "ho_va_ten", "nam_sinh", "que_quan"]);
  assertOpensInWord(`${OUT}/compiled.docx`);
  log("Lưu: metadata v3 với 4 biến, file mẫu mở được bằng MS Word");

  // 7. Reopen saved template
  await page.goto(base + "/templates/v3-test/visual-editor");
  await lineWith("Dòng thêm bằng bàn phím").waitFor();
  await page.locator("aside").getByText("[ho_va_ten]").waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/reopened.png` });
  log("Mở lại template đã lưu");
  assert.deepEqual(errors, [], "không có lỗi JS");
  console.log("V3 EDITOR BROWSER TEST: PASS");
} finally {
  await browser?.close();
  await server.close();
}
