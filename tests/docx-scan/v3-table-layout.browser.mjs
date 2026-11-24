import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";
import { chromium } from "playwright";
import PizZip from "pizzip";
import { wordAvailable } from "../acceptance/wordCheck.mjs";

const out = "tests/v3-fixtures/out/table-layout";
await mkdir(out, { recursive: true });
const widths = [720, 900, 1150, 1640, 1050, 1260, 2890];
const labels = ["Số TT", "Họ và tên", "Ngày tháng năm sinh", "Nơi công tác (hoặc nơi thường trú)",
  "Chức danh", "Trình độ chuyên môn", "Tỷ lệ (%) đóng góp vào việc tạo ra sáng kiến (ghi rõ đối với từng đồng tác giả (nếu có))"];
const keys = ["so_tt", "ho_va_ten", "ngay_thang_nam_sinh", "noi_cong_tac", "chuc_danh", "trinh_do_chuyen_mon", "ty_le_dong_gop"];
const cell = (width, text, bold) => `<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="${width}"/></w:tcPr><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr><w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>${text}</w:t></w:r></w:p></w:tc>`;
const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => `<w:${side} w:val="single" w:sz="4"/>`).join("");
const sourceZip = new PizZip(await readFile("tests/v3-fixtures/source.docx"));
sourceZip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:tbl><w:tblPr><w:tblW w:type="dxa" w:w="9610"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>
<w:tblGrid>${widths.map((width) => `<w:gridCol w:w="${width}"/>`).join("")}</w:tblGrid>
<w:tr><w:trPr><w:tblHeader/></w:trPr>${widths.map((width, i) => cell(width, labels[i], true)).join("")}</w:tr>
<w:tr>${widths.map((width) => cell(width, "", false)).join("")}</w:tr></w:tbl><w:p/>
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`);
const source = sourceZip.generate({ type: "nodebuffer" });
await writeFile(`${out}/source.docx`, source);
const server = await createServer({ server: { host: "127.0.0.1", port: 5187 }, logLevel: "error" });
let browser;
let applied = 0;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await server.transformIndexHtml("/table-layout.html", `<html><body><div id="root"></div><script type="module">
import React from 'react';
import { createRoot } from 'react-dom/client';
import { TemplateDocxEditor } from '/src/features/templateEditorV3/TemplateDocxEditor.tsx';
import '/src/index.css';
import { apiClient } from '/src/lib/axios.ts';
apiClient.defaults.baseURL = location.origin + '/test-api';
const file = new File([await (await fetch('/table-input.docx')).blob()], 'table.docx', {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
createRoot(document.getElementById('root')).render(React.createElement(TemplateDocxEditor, {file, onSave: async () => {}}));
</script></body></html>`);
  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on("pageerror", (error) => console.error(error.message));
  page.setDefaultTimeout(60000);
  await page.route("**/table-layout.html", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.route("**/table-input.docx", (route) => route.fulfill({ body: source }));
  await page.route("**/test-api/api/form-templates/v3/analyze", (route) => route.fulfill({ json: { code: 1000, result: {
    tables: [{ index: 0, tableKey: "bang_1", dataTable: true, borderSource: "table", rowCount: 2, gridColumns: 7,
      headerRows: 1, templateRow: 1, scanned: applied > 0, warnings: [], columns: keys.map((key, i) => ({ gridStart: i, gridSpan: 1, key, label: labels[i] })) }],
    controls: [], problems: [],
  } } }));
  await page.route("**/test-api/api/form-templates/v3/tables/0/apply", async (route) => {
    const request = route.request();
    const form = await new Request(base, { method: "POST", headers: request.headers(), body: request.postDataBuffer() }).formData();
    const input = `${out}/export-${applied}.docx`, output = `${out}/applied-${applied}.docx`;
    await writeFile(input, Buffer.from(await form.get("file").arrayBuffer()));
    execFileSync("java", ["-cp", process.env.KLTN_BE_CLASSES || "../KLTN-BE/target/classes", "tests/v3-fixtures/TableCli.java", input, output, "0"], { timeout: 30000 });
    applied++;
    await route.fulfill({ contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", body: await readFile(output) });
  });
  await page.goto(base + "/table-layout.html");
  await page.getByRole("button", { name: "Quét tự động", exact: true }).waitFor();
  await page.waitForFunction(() => window.__kltnSuperdoc && document.querySelector(".superdoc-line"));
  const geometry = () => page.evaluate(() => {
    const cells = [...document.querySelectorAll(".superdoc-table-fragment > [data-superdoc-table-row-role]")];
    return cells.slice(0, 7).map((cell) => {
      const rect = cell.getBoundingClientRect();
      return { width: rect.width, height: rect.height, text: cell.textContent };
    });
  });
  await page.waitForTimeout(1200);
  const before = await geometry();
  assert.equal(before.length, 7, "seven header cells must be measured");
  await page.screenshot({ path: `${out}/before.png`, fullPage: true });
  for (let scan = 0; scan < 2; scan++) {
    await page.getByRole("button", { name: "Quét tự động", exact: true }).click();
    await page.getByRole("menuitem", { name: "Quét bảng", exact: true }).click();
    await page.getByRole("button", { name: scan === 0 ? "Tạo biến cho bảng này" : "Quét lại bảng này" }).click();
    await page.locator('[data-sdt-tag="kltn:bang_1.ho_va_ten"]').first().waitFor();
    await page.waitForFunction(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /^Đang/.test(el.textContent ?? "")));
    await page.waitForTimeout(1200);
    const after = await geometry();
    assert.equal(after.length, before.length);
    for (let i = 0; i < 7; i++) {
      assert.ok(Math.abs(after[i].width - before[i].width) < 2, `column ${i}: ${before[i].width} → ${after[i].width}`);
      assert.ok(Math.abs(after[i].height - before[i].height) < 2, `header height ${i}: ${before[i].height} → ${after[i].height}`);
      assert.equal(after[i].text, before[i].text);
    }
  }
  await page.screenshot({ path: `${out}/after.png`, fullPage: true });
  const final = await page.evaluate(async () => {
    const { SuperDocAdapter } = await import('/src/features/templateEditorV3/superDocAdapter.ts');
    return [...new Uint8Array(await (await new SuperDocAdapter(window.__kltnSuperdoc).exportDocx()).arrayBuffer())];
  });
  await writeFile(`${out}/final.docx`, Buffer.from(final));
  assert.equal(applied, 2, "both scans must reach the real backend transformer");
  if (wordAvailable()) {
    // The browser honors tblGrid even with AutoFit; Word redistributes it based on the new placeholders.
    // Keep an AutoFit control to prove the fixture actually reproduces the reported regression in Word.
    const baseline = new PizZip(await readFile(`${out}/applied-0.docx`));
    baseline.file("word/document.xml", baseline.file("word/document.xml").asText().replace(/<w:tblLayout\b[^>]*\/>/g, ""));
    await writeFile(`${out}/baseline-autofit.docx`, baseline.generate({ type: "nodebuffer" }));
    const metrics = JSON.parse(execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
      "tests/acceptance/word-table-layout.ps1", `${out}/source.docx`, `${out}/final.docx`, `${out}/baseline-autofit.docx`],
    { encoding: "utf8", timeout: 60000 }));
    assert.ok(metrics[2].HeaderHeight > metrics[0].HeaderHeight * 1.5, "AutoFit control must reproduce header growth in Word");
    assert.ok(Math.abs(metrics[1].HeaderHeight - metrics[0].HeaderHeight) < 1, "Word header height preserved");
    metrics[0].Widths.forEach((width, i) => assert.ok(Math.abs(metrics[1].Widths[i] - width) < 1, `Word column ${i} width preserved`));
    await writeFile(`${out}/word-metrics.json`, JSON.stringify(metrics, null, 2));
    console.log(`Word: header ${metrics[0].HeaderHeight.toFixed(2)} → ${metrics[1].HeaderHeight.toFixed(2)} pt (AutoFit control: ${metrics[2].HeaderHeight.toFixed(2)} pt)`);
  } else {
    console.log("SKIP Word geometry: Microsoft Word is not available");
  }
  console.log("PASS: unequal columns and long header preserved through two real backend scans and SuperDoc reloads");
} finally {
  await browser?.close();
  await server.close();
}
