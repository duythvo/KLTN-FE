import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";
import { chromium } from "playwright";
import PizZip from "pizzip";
import { assertOpensInWord } from "../acceptance/wordCheck.mjs";

const out = "tests/v3-fixtures/out/rename";
await mkdir(out, { recursive: true });
const zip = new PizZip(await readFile("tests/v3-fixtures/source.docx"));
let id = 100;
const control = (key, text, properties = "<w:text/>") => `<w:sdt><w:sdtPr><w:id w:val="${++id}"/><w:tag w:val="kltn:${key}"/><w:alias w:val="Biến ${key}"/>${properties}</w:sdtPr><w:sdtContent><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:i/><w:sz w:val="26"/></w:rPr><w:t>${text}</w:t></w:r></w:sdtContent></w:sdt>`;
const datePart = (part, format) => control("ngay_lap", `[${part}]`, `<w:date><w:dateFormat w:val="${format}"/></w:date>`);
zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"><w:body>
<w:p>${control("ho_va_ten", "[ho_va_ten]")}</w:p>
<w:p>${control("ho_va_ten", "[ho_va_ten]")}</w:p>
<w:p>${control("ho_va_ten", "Nguyễn Văn An")}</w:p>
<w:p>${datePart("ngày", "dd")}<w:r><w:t> / </w:t></w:r>${datePart("tháng", "MM")}<w:r><w:t> / </w:t></w:r>${datePart("năm", "yyyy")}</w:p>
<w:p>${control("chap_thuan:co", "☐", '<w14:checkbox><w14:checked w14:val="0"/></w14:checkbox>')}</w:p>
<w:p>${control("nam_hoc", "[nam_hoc]")}</w:p>
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`);
const source = zip.generate({ type: "nodebuffer" });
const server = await createServer({ server: { host: "127.0.0.1", port: 5188 }, logLevel: "error" });
let browser;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const html = await server.transformIndexHtml("/rename.html", `<html><body><div id="root"></div><script type="module">
import React from 'react';
import { createRoot } from 'react-dom/client';
import { TemplateDocxEditor } from '/src/features/templateEditorV3/TemplateDocxEditor.tsx';
import '/src/index.css';
window.snapshotRef = { current: null };
const file = new File([await (await fetch('/rename.docx')).blob()], 'rename.docx', {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
createRoot(document.getElementById('root')).render(React.createElement(TemplateDocxEditor, {file, snapshotRef: window.snapshotRef,
initialFields: [{name: 'ho_va_ten', label: 'Họ tên tác giả', type: 'text', required: true, confidence: 1, smartType: 'user_data', userFieldKey: 'fullName'}], onSave: async () => {}}));
</script></body></html>`);
  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.setDefaultTimeout(30000);
  page.on("pageerror", (error) => console.error(error.message));
  await page.route("**/rename.html", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.route("**/rename.docx", (route) => route.fulfill({ body: source }));
  await page.goto(base + "/rename.html");
  await page.locator('[data-sdt-tag="kltn:ho_va_ten"]').first().waitFor();
  const edit = page.locator("[data-field-editor]");
  const rename = async (oldKey, newKey) => {
    await page.getByRole("button", { name: `Sửa biến ${oldKey}`, exact: true }).click();
    await edit.getByRole("textbox", { name: /Mã biến \(trong Word\)/ }).fill(newKey);
    await edit.getByRole("button", { name: "Đổi", exact: true }).click();
    await page.getByRole("button", { name: `Sửa biến ${newKey}`, exact: true }).waitFor();
    await page.waitForFunction(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /^Đang/.test(el.textContent ?? "")));
  };
  const controls = () => page.evaluate(async () => (await window.__kltnSuperdoc.getDocumentApi().contentControls.list()).items
    .filter((item) => item.properties.tag?.startsWith("kltn:"))
    .map((item) => ({ tag: item.properties.tag, text: item.text, type: item.controlType })));
  await rename("ho_va_ten", "ho_ten");
  let current = await controls();
  assert.deepEqual(current.filter((c) => c.tag === "kltn:ho_ten").map((c) => c.text), ["[ho_ten]", "[ho_ten]", "Nguyễn Văn An"]);
  assert.ok(current.every((c) => c.tag !== "kltn:ho_va_ten"));
  await rename("ho_ten", "ten_tac_gia");
  await rename("ngay_lap", "ngay_tao");
  await rename("chap_thuan", "dong_y");
  current = await controls();
  assert.deepEqual(current.filter((c) => c.tag === "kltn:ten_tac_gia").map((c) => c.text), ["[ten_tac_gia]", "[ten_tac_gia]", "Nguyễn Văn An"]);
  assert.deepEqual(current.filter((c) => c.tag === "kltn:ngay_tao").map((c) => c.text), ["[ngày]", "[tháng]", "[năm]"]);
  assert.ok(current.some((c) => c.tag === "kltn:dong_y:co" && c.type === "checkbox"));
  const snapshot = await page.evaluate(async () => {
    const snapshot = await window.snapshotRef.current();
    return { fields: snapshot.fields, bytes: [...new Uint8Array(await snapshot.docx.arrayBuffer())] };
  });
  const renamed = snapshot.fields.find((field) => field.name === "ten_tac_gia");
  assert.equal(renamed.label, "Họ tên tác giả");
  assert.equal(renamed.required, true);
  assert.equal(renamed.smartType, "user_data");
  assert.equal(renamed.userFieldKey, "fullName");
  assert.equal(snapshot.fields.filter((field) => field.name === "ten_tac_gia").length, 1);
  assert.ok(snapshot.fields.every((field) => !["ho_va_ten", "ho_ten", "ngay_lap", "chap_thuan"].includes(field.name)));
  const output = Buffer.from(snapshot.bytes);
  await writeFile(`${out}/renamed.docx`, output);
  const xml = new PizZip(output).file("word/document.xml").asText();
  const exported = await page.evaluate((xml) => {
    const w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    return [...doc.getElementsByTagNameNS(w, "sdt")].filter((sdt) => sdt.getElementsByTagNameNS(w, "tag")[0]?.getAttributeNS(w, "val") === "kltn:ten_tac_gia")
      .map((sdt) => ({
        text: [...sdt.getElementsByTagNameNS(w, "t")].map((t) => t.textContent).join(""),
        bold: sdt.getElementsByTagNameNS(w, "b").length > 0,
        italic: sdt.getElementsByTagNameNS(w, "i").length > 0,
        font: sdt.getElementsByTagNameNS(w, "rFonts")[0]?.getAttributeNS(w, "ascii"),
        size: sdt.getElementsByTagNameNS(w, "sz")[0]?.getAttributeNS(w, "val"),
      }));
  }, xml);
  assert.deepEqual(exported.map((c) => c.text), ["[ten_tac_gia]", "[ten_tac_gia]", "Nguyễn Văn An"]);
  for (const control of exported) {
    assert.ok(control.bold && control.italic, "renaming must preserve run formatting");
    assert.equal(control.font, "Times New Roman");
    assert.equal(control.size, "26");
  }
  // Re-open the exported document and inspect the on-page controls as well as the saved metadata.
  await page.evaluate(async (bytes) => {
    const { SuperDocAdapter } = await import('/src/features/templateEditorV3/superDocAdapter.ts');
    await new SuperDocAdapter(window.__kltnSuperdoc).replaceDocument(new File([new Uint8Array(bytes)], 'renamed.docx', {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
  }, snapshot.bytes);
  const badges = page.locator('.superdoc-page .superdoc-structured-content-inline[data-sdt-tag="kltn:ten_tac_gia"]');
  await badges.first().waitFor();
  const visibleText = await badges.evaluateAll((elements) => elements.map((el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll(".superdoc-structured-content-inline__label").forEach((label) => label.remove());
    return copy.textContent;
  }));
  assert.deepEqual(visibleText, ["[ten_tac_gia]", "[ten_tac_gia]", "Nguyễn Văn An"]);
  await page.screenshot({ path: `${out}/renamed.png`, fullPage: true });
  assertOpensInWord(`${out}/renamed.docx`);
  console.log("PASS: rename updates all placeholders, preserves custom text/formatting/date parts/checkboxes/schema, and survives DOCX reload");
} finally {
  await browser?.close();
  await server.close();
}
