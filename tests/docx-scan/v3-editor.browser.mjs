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
  // a new template: the "Tạo biểu mẫu" dialog is shown over the editor, which already starts behind it
  const createDialog = page.locator("[data-create-dialog]");
  await createDialog.getByLabel("File Word").setInputFiles({ name: "mau.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: source });
  await createDialog.getByRole("button", { name: "Mở trình soạn thảo" }).click();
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

  // the formatting toolbar fits the editor width and stays above the pages while scrolling
  const toolbarState = async () => page.evaluate(() => {
    const tb = document.querySelector(".kltn-v3-editor .superdoc-toolbar-container");
    const area = tb.closest(".overflow-auto");
    const t = tb.getBoundingClientRect(), a = area.getBoundingClientRect();
    return { visible: t.top >= a.top - 1 && t.bottom <= a.bottom, fits: tb.scrollWidth <= tb.clientWidth + 1 && area.scrollWidth <= area.clientWidth + 1 };
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(800);
  await page.evaluate(() => { document.querySelector(".kltn-v3-editor .superdoc-toolbar-container").closest(".overflow-auto").scrollTop = 900; });
  await page.waitForTimeout(300);
  assert.deepEqual(await toolbarState(), { visible: true, fits: true }, "thanh công cụ gọn trong khung và luôn hiện khi cuộn (màn hình 1366)");
  await page.evaluate(() => { document.querySelector(".kltn-v3-editor .superdoc-toolbar-container").closest(".overflow-auto").scrollTop = 0; });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.waitForTimeout(800);
  log("Thanh công cụ vừa khung (1366 px, không cuộn ngang) và ghim trên trang khi cuộn");

  // SuperDoc's toolbar, its dropdowns and the right-click menu are in Vietnamese (no English left but names)
  const english = new Set();
  const KEEP = /^(Arial|Courier New|Times New Roman|Inch|cam|Ctrl\+.+|([IVXivx]+\.\s?)+|\d.*|.*\d+%|1(Center|ChapterTitle|Content|Formula)|Colorful List - Accent 11)$/;
  const collectEnglish = async () => {
    const found = await page.evaluate(() => {
      const out = [];
      for (const root of document.querySelectorAll(".superdoc-toolbar-container, .sd-toolbar-dropdown-menu, .sd-font-combobox__listbox, .v2-context-menu")) {
        for (const e of [root, ...root.querySelectorAll("*")]) {
          if (e.closest(".superdoc-page")) continue;
          for (const a of ["title", "aria-label", "placeholder"]) { const v = e.getAttribute(a); if (v) out.push(v); }
          for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim()) out.push(n.data.trim());
        }
      }
      return out;
    });
    for (const t of found) if (/[A-Za-z]{3,}/.test(t) && !/[à-ỹđ]/i.test(t) && !KEEP.test(t)) english.add(t);
  };
  await collectEnglish();
  const toolbarButtons = page.locator(".kltn-v3-editor .superdoc-toolbar-container [role=button]");
  for (let i = 0; i < await toolbarButtons.count(); i++) {
    if (!(await toolbarButtons.nth(i).isVisible())) continue;
    await toolbarButtons.nth(i).click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(150);
    await collectEnglish();
    await page.keyboard.press("Escape");
  }
  for (const text of ["Họ và tên", "Quê quán"]) {
    const b = await boxOf(text);
    await page.mouse.click(b.x + 10, b.y + b.height / 2, { button: "right" });
    await page.locator(".v2-context-menu").first().waitFor();
    await page.waitForTimeout(300);
    await collectEnglish();
    await page.keyboard.press("Escape");
  }
  assert.deepEqual([...english], [], "thanh công cụ và menu chuột phải còn chữ tiếng Anh");
  // "/" (typed in dates) does not open a menu
  const slashAt = await boxOf("Họ và tên");
  await page.mouse.click(slashAt.x + 2, slashAt.y + slashAt.height / 2);
  await page.keyboard.type("/");
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".v2-context-menu").count(), 0, "gõ '/' không mở menu");
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(400);
  log("Thanh công cụ, menu thả xuống và menu chuột phải hiển thị tiếng Việt; gõ '/' không mở menu");

  // Drop targets: every painted line of the body and of text boxes accepts the caret (no "selection-target-unsupported")
  const rejected = await page.evaluate(async () => {
    const { textPointAt } = await import("/src/features/templateEditorV3/hitTest.ts");
    const sd = window.__kltnSuperdoc;
    const bad = [];
    for (const line of document.querySelectorAll(".superdoc-line")) {
      const story = line.closest("[data-layout-story]")?.getAttribute("data-layout-story") ?? "body";
      if (!/^(body|textbox:)/.test(story)) continue; // header / footer are not drop targets
      line.scrollIntoView({ block: "center" });
      await new Promise((r) => requestAnimationFrame(r));
      const b = line.getBoundingClientRect();
      for (const x of [b.left + 3, b.left + b.width / 2, b.right - 3]) {
        const hit = textPointAt(x, b.top + b.height / 2);
        if (!hit) { bad.push(`${line.textContent.slice(0, 30)}: không xác định`); continue; }
        const p = { kind: "text", blockId: hit.blockId, offset: hit.offset, story: hit.story };
        let r = await sd.activeEditor.authoring.setSelectionTarget({ target: { kind: "selection", start: p, end: p } });
        // transient: the page is briefly busy (draft export); the app retries the same way (SuperDocAdapter.setCaret)
        for (let i = 0; !r.ok && r.reason === "host-not-ready" && i < 30; i++) {
          await new Promise((res) => setTimeout(res, 50));
          r = await sd.activeEditor.authoring.setSelectionTarget({ target: { kind: "selection", start: p, end: p } });
        }
        if (!r.ok) bad.push(`${line.textContent.slice(0, 30)} @${Math.round(x - b.left)}: ${r.reason}`);
      }
    }
    return bad;
  });
  assert.deepEqual(rejected, [], "mọi vị trí thả trong thân văn bản đều hợp lệ");
  log("Mọi dòng (đầu dòng, giữa, cuối; danh sách, dòng trống, ô bảng) nhận được vị trí thả biến");

  // Backend unreachable: a clear message instead of "Network Error"
  await page.route("**/test-api/api/form-templates/v3/analyze", (route) => route.abort("connectionrefused"));
  await page.getByRole("button", { name: "Quét tự động" }).click();
  await page.getByRole("menuitem", { name: "Quét bảng" }).click();
  await page.getByText(/Không kết nối được máy chủ KLTN-BE/).first().waitFor();
  await page.unroute("**/test-api/api/form-templates/v3/analyze");
  await page.waitForFunction(() => ![...document.querySelectorAll("[role=status]")].some((e) => /^Đang/.test(e.textContent ?? "")));
  log("Backend không chạy: báo 'Không kết nối được máy chủ KLTN-BE' thay vì Network Error");

  // 1. Table scan (first, because the mocked apply returns a scan of the pristine source)
  await page.getByRole("button", { name: "Quét tự động" }).click();
  await page.getByRole("menuitem", { name: "Quét bảng" }).click();
  await page.getByText("Bảng dữ liệu (1)").waitFor();
  await page.getByText("1 bảng không có viền ngoài đầy đủ").waitFor();
  await page.getByRole("button", { name: "Tạo biến cho bảng này" }).click();
  await page.locator("aside").getByText("[bang_2]").waitFor();
  await lineWith("Họ và tên").waitFor();
  await page.waitForTimeout(1500);
  assert.ok(await page.locator('[data-sdt-tag="kltn:bang_2.ho_va_ten"]').count() > 0, "ô cột ho_va_ten được vẽ trong bảng");
  log("Quét bảng: bang_2 với 4 cột");

  // 2. Sweep "Họ và tên" → the variable is created at once (no confirmation), configured on the right
  const sweep = async (text, chars = text.length, { ctrl = true } = {}) => {
    const box = await page.evaluate(({ text, chars }) => {
      const runs = [...document.querySelectorAll(".superdoc-text-run")].filter((e) => !e.closest("[data-sdt-tag]"));
      const el = runs.find((e) => e.textContent.includes(text));
      el.scrollIntoView({ block: "center" });
      const node = el.firstChild, at = node.data.indexOf(text);
      const range = document.createRange();
      range.setStart(node, at); range.setEnd(node, at + chars);
      const r = range.getBoundingClientRect();
      return { x: r.left, y: r.top + r.height / 2, w: r.width };
    }, { text, chars });
    if (ctrl) await page.keyboard.down("Control");
    await page.mouse.move(box.x + 1, box.y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w - 1, box.y, { steps: 10 });
    await page.mouse.up();
    if (ctrl) await page.keyboard.up("Control");
  };
  /** Waits until the editor finished the change it is applying ("Đang …" status). */
  const idle = async () => {
    await page.waitForTimeout(250);
    await page.waitForFunction(() => ![...document.querySelectorAll("[role=status]")].some((e) => /^Đang/.test(e.textContent ?? "")), null, { timeout: 60000 });
  };
  const editor = page.locator("[data-field-editor]");
  const panelList = page.getByRole("list", { name: "Danh sách biến" });
  await sweep("Họ và tên");
  const badge = page.locator('[data-sdt-tag="kltn:ho_va_ten"]').first();
  await badge.waitFor();
  await editor.waitFor();
  await idle();
  assert.equal(await editor.getByLabel("Nhãn trên form").inputValue(), "Họ và tên");
  // "Họ và tên" is recognised as a smart field: prefilled from the user's profile
  assert.equal(await editor.getByLabel("Loại field").inputValue(), "smart:user_data");
  assert.equal(await editor.getByLabel("Thông tin lấy tự động").inputValue(), "fullName");
  const bg = await badge.evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.equal(bg, "rgb(255, 228, 230)", "badge trường thông minh (dữ liệu người dùng) màu hồng");
  const hoTenLine = await visibleLine('[data-sdt-tag="kltn:ho_va_ten"]');
  assert.ok(hoTenLine.startsWith("Họ và tên: [ho_va_ten]"), `biến phải đứng sau dấu hai chấm: ${hoTenLine}`);
  log("Quét chuột 'Họ và tên' → tạo ngay [ho_va_ten] (không cần xác nhận), nguồn Dữ liệu người dùng · Họ và tên");

  await sweep("Chức vụ, chức danh");
  await page.locator('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]').first().waitFor();
  await idle();
  const chucVuLine = await visibleLine('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]');
  assert.ok(chucVuLine.includes(": [chuc_vu_chuc_danh]") && !chucVuLine.includes("....."), `biến thay dòng chấm: ${chucVuLine}`);
  log("Quét 'Chức vụ, chức danh' → [chuc_vu_chuc_danh] thay dòng chấm");

  // undo from the toast, and sweeping with the sweep mode off creates nothing
  await sweep("Đạo đức, lối sống");
  await page.locator('[data-sdt-tag^="kltn:dao_duc"]').first().waitFor();
  await idle();
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Hoàn tác" }).last().click();
  await idle();
  await page.waitForFunction(() => !document.querySelector('[data-sdt-tag^="kltn:dao_duc"]'));
  assert.ok(await lineWith("Đạo đức, lối sống").count(), "hoàn tác giữ nguyên chữ gốc");
  const countBefore = await panelList.locator("li").count();
  await sweep("Chính trị tư tưởng", undefined, { ctrl: false });
  await page.waitForTimeout(1200);
  assert.equal(await panelList.locator("li").count(), countBefore, "bôi đen không giữ Ctrl chỉ chọn chữ để sửa, không tạo biến");
  log("Hoàn tác biến vừa tạo; bôi đen không giữ Ctrl là sửa chữ, không tạo biến");

  // two sweeps back to back (the second while the first is still being created): both become variables
  await sweep("Đạo đức, lối sống");
  await page.waitForTimeout(400); // a quick person: move to the next line and sweep again (the editor may still be busy)
  await sweep("Chính trị tư tưởng");
  // the robot sweeps at coordinates measured before the first variable repaints the page, so the second selection
  // may be cut ("Chính trị"): what matters is that it is not dropped — two new variables, whatever their names
  await page.locator('[data-sdt-tag^="kltn:dao_duc"]').first().waitFor();
  for (let i = 0; i < 60 && (await panelList.locator("li").count()) < countBefore + 2; i++) await page.waitForTimeout(250);
  await idle();
  const added = (await panelList.locator("li").allTextContents()).map((t) => t.match(/\[([a-z0-9_]+)/)?.[1]).filter((k) => k && k !== "dao_duc" && /chinh|tri|tu_tuong/.test(k));
  assert.equal(added.length, 1, `lần quét thứ hai (khi editor đang tạo biến thứ nhất) cũng tạo biến: ${JSON.stringify(await panelList.locator("li").allTextContents())}`);
  log(`Hai lần Ctrl+quét liên tiếp: cả hai biến đều được tạo (dao_duc, ${added[0]})`);
  for (const key of ["dao_duc", added[0]]) {
    await panelList.locator("li").filter({ hasText: `[${key}` }).first().click();
    await editor.getByRole("button", { name: "Xoá" }).click();
    await idle();
  }

  // dates: a sweep on a "ngày … tháng … năm …" line makes ONE date variable, one control per blank (dd / MM / yyyy),
  // the printed year "2025" included; blanks touching the words get spaces ("ngày ....tháng" → "ngày 05 tháng")
  await sweep("ngày ....tháng");
  await page.waitForFunction(() => document.querySelectorAll('.superdoc-structured-content-inline[data-sdt-tag="kltn:ngay_ky"]').length === 3, null, { timeout: 20000 });
  await idle();
  assert.match(await visibleLine('[data-sdt-tag="kltn:ngay_ky"]'), /ngày \[ngày\] tháng \[tháng\] năm \[năm\]/);
  assert.equal(await editor.getByLabel("Loại field").inputValue(), "smart:current_date", "biến ngày lấy mặc định ngày hiện tại");
  log("Ctrl+quét dòng 'ngày ....tháng....năm 2025' → một biến [ngay_ky], 3 ô ngày/tháng/năm (thay cả năm in sẵn)");
  // "Ngày tháng": the other date lines and the printed school year of the title, created at once
  await page.getByRole("button", { name: "Quét tự động" }).click();
  await page.locator("[data-scan-dates]").click();
  await idle();
  const dateCard = page.locator("[data-date-scan]");
  await dateCard.waitFor();
  const dateItems = await dateCard.locator("li").allTextContents();
  assert.equal(dateItems.length, 3, `ngày tháng tìm thấy: ${JSON.stringify(dateItems)}`);
  assert.ok(dateItems.some((t) => t.includes("Năm học 2024-2025") && t.includes("Biến năm học")), "năm học in sẵn trong tiêu đề");
  await dateCard.getByRole("button", { name: "Tạo 3 biến" }).click();
  await idle();
  await page.waitForFunction(() => ["ngay_ky_2", "ngay_ky_3"].every((k) => document.querySelectorAll(`.superdoc-structured-content-inline[data-sdt-tag="kltn:${k}"]`).length === 3)
    && document.querySelectorAll('.superdoc-structured-content-inline[data-sdt-tag="kltn:nam_hoc"]').length === 1, null, { timeout: 20000 });
  assert.match(await visibleLine('[data-sdt-tag="kltn:ngay_ky_3"]'), /ngày \[ngày\] tháng \[tháng\]/); // "năm [năm]" wraps to the next line
  // the badge wraps to the next painted line: check the paragraph text itself
  const titleText = await page.evaluate(async () => JSON.stringify((await window.__kltnSuperdoc.getDocumentApi().getNodeById({ nodeId: "00000009", nodeType: "paragraph" })).node));
  assert.ok(titleText.includes("Năm học [nam_hoc]"), `tiêu đề: ${titleText}`);
  log("Nút 'Ngày tháng' → 2 dòng ngày ký khác + năm học in sẵn trong tiêu đề thành biến");

  // clicking a badge in the page opens it in the right-hand column
  await page.locator('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]').first().click();
  await page.waitForFunction(() => document.querySelector('[data-field-editor] input[aria-label="Nhãn trên form"]')?.value === "Chức vụ, chức danh");
  assert.equal(await editor.getByLabel("Loại field").inputValue(), "text");
  log("Bấm vào badge trong trang → cột phải mở 'Chỉnh sửa biến'");

  // "Nhân bản": the same variable once more right after it, ready to be dragged elsewhere
  await page.locator("aside").getByText("[ho_va_ten]").first().click();
  await editor.getByRole("button", { name: "Nhân bản" }).click();
  await idle();
  await page.waitForFunction(() => document.querySelectorAll('.superdoc-structured-content-inline[data-sdt-tag="kltn:ho_va_ten"]').length === 2);
  assert.ok((await visibleLine('[data-sdt-tag="kltn:ho_va_ten"]')).includes("[ho_va_ten] [ho_va_ten]"), "bản sao nằm ngay cạnh biến gốc");
  assert.equal(await page.locator("[data-field-editor]").getByText("Vị trí trong văn bản (2)").count(), 1);
  // drag the copy to "Đơn vị công tác:" — the loupe shows the page under the pointer while dragging
  const copy = page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:ho_va_ten"]').nth(1);
  const cb = await copy.boundingBox();
  const unitAt = await page.evaluate(() => {
    const el = [...document.querySelectorAll(".superdoc-text-run")].find((e) => !e.closest("[data-sdt-tag]") && e.textContent.includes("Đơn vị công tác:"));
    const at = el.firstChild.data.indexOf("Đơn vị công tác:") + "Đơn vị công tác:".length;
    const r = document.createRange(); r.setStart(el.firstChild, at - 1); r.setEnd(el.firstChild, at);
    const b = r.getBoundingClientRect(); return { x: b.right - 1, y: b.top + b.height / 2 };
  });
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await page.mouse.down();
  await page.mouse.move(unitAt.x, unitAt.y, { steps: 12 });
  const loupe = await page.evaluate(() => {
    const l = document.querySelector("[data-variable-drag-loupe]");
    return l && { shown: getComputedStyle(l).display !== "none", page: !!l.querySelector(".superdoc-page"), text: l.textContent.includes("Đơn vị công tác") };
  });
  assert.deepEqual(loupe, { shown: true, page: true, text: true }, "kính lúp hiện vùng trang dưới con trỏ khi kéo");
  await page.mouse.up();
  await idle();
  await page.waitForTimeout(600);
  assert.equal(await page.locator("[data-variable-drag-loupe]").count(), 0, "kính lúp biến mất khi thả");
  const unitLine = await page.evaluate(() => [...document.querySelectorAll(".superdoc-line")].find((l) => l.textContent.includes("Đơn vị công tác"))?.textContent ?? "");
  assert.ok(unitLine.includes("[ho_va_ten]"), `bản sao kéo sang dòng 'Đơn vị công tác': ${unitLine}`);
  log("Nhân bản [ho_va_ten] → bản sao cạnh biến gốc, kéo sang dòng khác (có kính lúp khi kéo)");
  // remove the copy again so the rest of the scenario is unchanged
  await page.evaluate(async () => {
    const api = window.__kltnSuperdoc.getDocumentApi();
    const items = (await api.contentControls.list()).items.filter((c) => c.properties.tag === "kltn:ho_va_ten");
    await api.contentControls.delete({ target: items[items.length - 1].target });
  });
  await idle();
  await page.waitForTimeout(600);

  // 3. Drag [chuc_vu_chuc_danh] onto the "Đơn vị công tác:" line
  const chucVu = page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:chuc_vu_chuc_danh"]').first();
  await chucVu.scrollIntoViewIfNeeded();
  const from = await chucVu.boundingBox();
  const dropAt = await page.evaluate(() => {
    const el = [...document.querySelectorAll(".superdoc-text-run")].find((e) => !e.closest("[data-sdt-tag]") && e.textContent.includes("Đơn vị công tác:"));
    const at = el.firstChild.data.indexOf("Đơn vị công tác:") + "Đơn vị công tác:".length;
    const r = document.createRange(); r.setStart(el.firstChild, at - 1); r.setEnd(el.firstChild, at);
    const b = r.getBoundingClientRect(); return { x: b.right - 1, y: b.top + b.height / 2 };
  });
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(dropAt.x, dropAt.y, { steps: 15 });
  await page.mouse.up();
  await idle();
  await page.waitForTimeout(600);
  const movedLine = await visibleLine('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]');
  assert.ok(movedLine.includes("Đơn vị công tác:[chuc_vu_chuc_danh]") || movedLine.includes("Đơn vị công tác: [chuc_vu_chuc_danh]"), `kéo thả biến sang dòng khác: ${movedLine}`);
  log("Kéo thả badge [chuc_vu_chuc_danh] sang dòng 'Đơn vị công tác'");

  // 3b. [ho_va_ten] → floating text box, then drag it freely
  if (existsSync(BE_CLASSES)) {
    await page.locator("aside").getByText("[ho_va_ten]").click();
    /** Box relative to its page (the editor reloads and scrolls back to the top after a backend transform). */
    const onPage = (locator) => locator.first().evaluate((e) => {
      const r = e.getBoundingClientRect(), p = e.closest(".superdoc-page").getBoundingClientRect();
      return { x: r.left - p.left, y: r.top - p.top };
    });
    const inlineBox = await onPage(page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:ho_va_ten"]'));
    await page.locator('[data-wrap-picker="text"] [data-wrap="Square"]').click();
    const shape = page.locator(".superdoc-textbox-shape").filter({ has: page.locator('[data-sdt-tag="kltn:ho_va_ten"]') });
    await shape.waitFor();
    assert.equal(floatSpec.mode, "floating");
    assert.ok(floatSpec.offsetXPt > 30, `ô nổi mở tại vị trí cũ của biến (x=${floatSpec.offsetXPt}pt)`);
    await page.waitForTimeout(1200);
    const placedAt = await onPage(page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:ho_va_ten"]'));
    assert.ok(Math.abs(placedAt.x - inlineBox.x) < 12 && Math.abs(placedAt.y - inlineBox.y) < 12, `ô nổi mở đúng chỗ cũ: ${JSON.stringify({ placedAt, inlineBox })}`);
    await shape.scrollIntoViewIfNeeded();
    const before = await shape.boundingBox();
    assert.equal(await page.locator('[data-wrap-picker="text"]').getAttribute("data-value"), "Square");
    await page.mouse.move(before.x + 3, before.y + 3);
    await page.mouse.down();
    await page.mouse.move(before.x + 123, before.y + 43, { steps: 15 });
    await page.mouse.up();
    await page.waitForTimeout(800);
    const after = await shape.boundingBox();
    assert.ok(Math.abs(after.x - before.x - 120) < 6 && Math.abs(after.y - before.y - 40) < 6, `kéo ô nổi: ${JSON.stringify({ before, after })}`);
    log("Biến [ho_va_ten] thành ô nổi (wrap vuông) và kéo tự do");

    // Alt held on release: [chuc_vu_chuc_danh] becomes a floating box exactly where it was dropped
    const cv = page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:chuc_vu_chuc_danh"]').first();
    await cv.scrollIntoViewIfNeeded();
    const cvFrom = await onPage(cv);
    const cvBox = await cv.boundingBox();
    await page.mouse.move(cvBox.x + 5, cvBox.y + cvBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(cvBox.x + 25, cvBox.y + cvBox.height / 2 + 5, { steps: 3 });
    await page.keyboard.down("Alt");
    await page.mouse.move(cvBox.x + 205, cvBox.y + cvBox.height / 2 + 30, { steps: 12 });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    const cvShape = page.locator(".superdoc-textbox-shape").filter({ has: page.locator('[data-sdt-tag="kltn:chuc_vu_chuc_danh"]') });
    await cvShape.waitFor({ timeout: 60000 });
    await idle();
    await page.waitForTimeout(1200);
    const cvAt = await onPage(cvShape);
    assert.ok(Math.abs(cvAt.x - (cvFrom.x + 200)) < 8 && Math.abs(cvAt.y - (cvFrom.y + 30)) < 8, `Alt+thả: ô nổi đặt đúng chỗ thả ${JSON.stringify({ cvFrom, cvAt })}`);
    log("Giữ Alt khi thả badge [chuc_vu_chuc_danh] → ô nổi đúng chỗ thả (+200, +30)");
  } else {
    log(`BỎ QUA ô nổi: chưa có ${BE_CLASSES} (chạy mvn compile trong KLTN-BE)`);
  }

  // 4. Signature frame at the caret (toolbar)
  const sigLine = await boxOf("I. KẾT QUẢ");
  await page.mouse.click(sigLine.x + 2, sigLine.y + sigLine.height / 2);
  await page.getByRole("button", { name: "Chèn" }).click();
  await page.getByRole("menuitem", { name: "Ô chữ ký" }).click();
  await panelList.getByText("[chu_ky]", { exact: true }).waitFor();
  assert.equal(await panelList.getByText("[chu_ky]", { exact: true }).count(), 1, "ô chữ ký chỉ có một biến");
  await idle();
  await editor.getByRole("radio", { name: "Chữ trên và dưới" }).click();
  await idle();
  await editor.locator('[data-wrap-picker="picture"]').locator("..").screenshot({ path: `${OUT}/wrap-picker.png` });
  log("Chèn ô chữ ký nổi, đổi wrap TopAndBottom");

  // a frame "Cùng dòng với chữ" is dragged too (it becomes free), and short drags land exactly
  await editor.getByRole("radio", { name: "Cùng dòng với chữ" }).click();
  await idle();
  await page.waitForFunction(() => document.querySelector('[data-wrap-picker="picture"]')?.getAttribute("data-value") === "Inline");
  const sigFrame = page.locator('.superdoc-page img[alt="Chữ ký [chu_ky]"]');
  for (const [dx, dy] of [[60, 25], [10, 0], [0, -12], [-25, 8]]) {
    await sigFrame.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const s0 = await sigFrame.boundingBox();
    await page.mouse.move(s0.x + s0.width / 2, s0.y + s0.height / 2);
    await page.mouse.down();
    await page.mouse.move(s0.x + s0.width / 2 + dx, s0.y + s0.height / 2 + dy, { steps: 6 });
    await page.mouse.up();
    await idle();
    await page.waitForTimeout(300);
    const s1 = await sigFrame.boundingBox();
    assert.ok(Math.abs(s1.x - s0.x - dx) < 3 && Math.abs(s1.y - s0.y - dy) < 3, `kéo khung chữ ký (${dx},${dy}): ${JSON.stringify({ s0, s1 })}`);
  }
  log("Khung chữ ký 'Cùng dòng với chữ' kéo được; kéo ngắn (10 px, 12 px) vẫn đúng vị trí");
  // the content control left in the line by a floating frame is only its anchor: never painted (no stray orange bar)
  await page.locator("aside").getByText("[chu_ky]").first().click();
  await page.waitForTimeout(300);
  const anchorPaint = await page.evaluate(() => ({
    anchors: [...document.querySelectorAll('[data-sdt-tag="kltn:chu_ky"]')].filter((e) => !e.querySelector("img")).map((e) => getComputedStyle(e).boxShadow),
    frame: getComputedStyle(document.querySelector('.superdoc-page img[alt$="[chu_ky]"]')).outlineStyle,
  }));
  assert.ok(anchorPaint.anchors.every((s) => s === "none"), `chỗ neo của khung nổi không được tô: ${JSON.stringify(anchorPaint)}`);
  assert.equal(anchorPaint.frame, "solid", "khung chữ ký đang chọn có viền cam");
  log("Chỗ neo của khung nổi không hiện vạch cam; viền chọn nằm trên khung chữ ký");

  // 4b. Sweep a text, then "Loại field" = Chữ ký → a signature frame at that place, dragged freely on the page
  await sweep("Tác phong, lề lối làm việc");
  await page.locator('[data-sdt-tag="kltn:tac_phong_le_loi"]').first().waitFor();
  await idle();
  await editor.getByLabel("Loại field").selectOption("signature");
  const frame = page.locator('.superdoc-page img[alt="Chữ ký [tac_phong_le_loi]"]');
  await frame.waitFor();
  await idle();
  assert.equal(await page.locator('.superdoc-structured-content-inline[data-sdt-tag="kltn:tac_phong_le_loi"]').filter({ hasText: "[tac_phong_le_loi]" }).count(), 0, "chữ [tac_phong_le_loi] được thay bằng khung");
  await frame.scrollIntoViewIfNeeded();
  const f0 = await frame.boundingBox();
  await page.mouse.move(f0.x + f0.width / 2, f0.y + f0.height / 2);
  await page.mouse.down();
  await page.mouse.move(f0.x + f0.width / 2 + 120, f0.y + f0.height / 2 + 40, { steps: 15 });
  await page.mouse.up();
  await idle();
  await page.waitForTimeout(500);
  const f1 = await frame.boundingBox();
  assert.ok(Math.abs(f1.x - f0.x - 120) < 3 && Math.abs(f1.y - f0.y - 40) < 3, `kéo khung chữ ký: ${JSON.stringify({ f0, f1 })}`);
  log("Quét chữ → đổi Loại field = Chữ ký → khung chữ ký tại chỗ, kéo thả tự do (+120, +40)");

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
  assert.deepEqual(names, ["bang_2", "chu_ky", "chuc_vu_chuc_danh", "ho_va_ten", "nam_hoc", "ngay_ky", "ngay_ky_2", "ngay_ky_3", "tac_phong_le_loi"]);
  assert.deepEqual(metadata.fields.filter((f) => f.name.startsWith("ngay_ky")).map((f) => [f.type, f.smartType]), [["date", "current_date"], ["date", "current_date"], ["date", "current_date"]]);
  assert.equal(metadata.fields.find((f) => f.name === "nam_hoc").smartType, "academic_year");
  assert.equal(metadata.fields.find((f) => f.name === "tac_phong_le_loi").type, "signature");
  assert.deepEqual(metadata.fields.find((f) => f.name === "bang_2").columns.map((c) => c.name), ["stt", "ho_va_ten", "nam_sinh", "que_quan"]);
  assertOpensInWord(`${OUT}/compiled.docx`);
  log("Lưu: metadata v3 với 9 biến (có 3 biến ngày, 1 năm học), file mẫu mở được bằng MS Word");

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
