import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";
import { chromium } from "playwright";
import PizZip from "pizzip";

const out = "tests/v3-fixtures/out/repeat";
await mkdir(out, { recursive: true });
const zip = new PizZip(await readFile("tests/v3-fixtures/source.docx"));
const escapeXml = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const run = (text, props = "") => `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/>${props}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
const paragraph = (text, number = false, extra = "") => `<w:p><w:pPr><w:spacing w:after="160" w:line="360" w:lineRule="auto"/>${number ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : ""}</w:pPr>${run(text)}${extra}</w:p>`;
const labels = ["Tên sáng kiến", "Họ và tên tác giả", "Về hiệu quả thực tế đạt được và ảnh hưởng tích cực đối với đơn vị", "Khả năng tiếp tục duy trì, phát triển mở rộng kết quả thực hiện", "Tính độc đáo, sáng tạo của ý tưởng và hợp lý trong triển khai áp dụng", "Kết luận về sáng kiến 1"];
const instructions = " (hiệu quả đạt được so với khi chưa áp dụng sáng kiến; tác động có được trong việc nâng cao trình độ nghiệp vụ, phát triển kỹ năng của người lao động và ảnh hưởng đối với đơn vị): ";
zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
${paragraph("II. Đánh giá sáng kiến")}
<w:p><w:pPr><w:spacing w:after="160" w:line="360"/></w:pPr>${run("Sáng kiến 1:", "<w:b/>")}</w:p>
${labels.map((label, i) => paragraph(label + (i === 2 ? "" : ": "), true, (i === 2 ? run(instructions, "<w:i/>") : "") + run("...................."))).join("\n")}
${paragraph("Thư ký")}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900"/></w:sectPr></w:body></w:document>`);
zip.file("word/numbering.xml", `<?xml version="1.0"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="360"/></w:tabs><w:ind w:left="360" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`);
const source = zip.generate({ type: "nodebuffer" });
await writeFile(`${out}/source.docx`, source);
const server = await createServer({ server: { host: "127.0.0.1", port: 5191 }, logLevel: "error", plugins: [{
  name: "repeat-browser-fixture",
  configureServer(devServer) {
    devServer.middlewares.use(async (req, res, next) => {
  if (req.url === "/repeat.docx") {
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.end(source);
  } else if (req.url === "/repeat.html") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(await devServer.transformIndexHtml("/repeat.html", `<html><body style="margin:0"><div id="root"></div><script type="module">
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import { TemplateDocxEditor } from '/src/features/templateEditorV3/TemplateDocxEditor.tsx';
import '/src/index.css';
window.snapshotRef = { current: null };
const file = new File([await (await fetch('/repeat.docx')).blob()], 'repeat.docx', {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
createRoot(document.getElementById('root')).render(React.createElement(React.Fragment, null,
React.createElement(Toaster), React.createElement(TemplateDocxEditor, {file, snapshotRef: window.snapshotRef, onSave: async () => {}})));
</script></body></html>`));
  } else next();
    });
  },
}] });
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
if (process.argv.includes("--serve")) {
  console.log(`Repeat fixture: ${base}/repeat.html`);
  await new Promise(() => {});
} else {
  let browser;
  try {
    browser = await chromium.launch({ headless: true, channel: "chrome" });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
    page.setDefaultTimeout(30000);
    page.on("pageerror", (error) => console.error(error.message));
    await page.goto(base + "/repeat.html");
    await page.locator(".superdoc-page .superdoc-text-run").first().waitFor();
    // The mouse gesture is deliberately real: pointer-up must create a group, then allow nested sweeps.
    const box = async (text) => page.locator(".superdoc-page .superdoc-text-run").filter({ hasText: text }).first().boundingBox();
    const sweep = async (from, to) => {
      await page.mouse.click(from.x, from.y);
      await page.keyboard.down("Shift");
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 20 });
      await page.mouse.up();
      await page.keyboard.up("Shift");
    };
    await page.getByRole("radio", { name: "Nhóm lặp lại", exact: true }).click();
    const start = await box("Sáng kiến 1:");
    const end = await box(labels[5]);
    await sweep({ x: start.x + 1, y: start.y + start.height / 2 }, { x: end.x + end.width + 130, y: end.y + end.height / 2 });
    await page.locator("[data-repeat-editor]").waitFor();
    await page.locator("[data-repeat-group-outline]").waitFor();
    const outlineState = () => page.evaluate(() => {
      const outlines = [...document.querySelectorAll('[data-repeat-group-outline]')];
      const fragments = [...document.querySelectorAll('.superdoc-structured-content-block[data-sdt-tag^="kltn:repeat:"]')];
      const internal = [...document.querySelectorAll('[data-sdt-tag^="kltn:repeat:"]')];
      const box = outlines[0]?.getBoundingClientRect();
      return {
        outlines: outlines.length,
        fragments: fragments.length,
        internalOutlines: internal.filter(el => getComputedStyle(el).outlineStyle !== 'none').length,
        internalBorders: internal.filter(el => parseFloat(getComputedStyle(el).borderTopWidth) > 0).length,
        containsEveryFragment: !!box && fragments.every(el => { const r = el.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1; }),
        interceptsMouse: outlines.some(el => getComputedStyle(el).pointerEvents !== 'none'),
        visibleLabels: [...document.querySelectorAll('[data-sdt-tag^="kltn:repeat:"] > .superdoc-structured-content-block__label')].filter(el => getComputedStyle(el).display !== 'none').length,
      };
    });
    const assertOutline = async () => {
      const state = await outlineState();
      assert.equal(state.outlines, 1, 'one outer outline per group on this page');
      assert.equal(state.fragments, 7, 'all seven selected paragraphs belong to the group');
      assert.equal(state.internalOutlines, 0, 'no borders around individual words or paragraphs');
      assert.equal(state.internalBorders, 0);
      assert.equal(state.visibleLabels, 0);
      assert.ok(state.containsEveryFragment);
      assert.equal(state.interceptsMouse, false);
    };
    await assertOutline();
    await page.mouse.move(1550, 1000);
    await page.screenshot({ path: `${out}/group.png`, fullPage: true });
    for (let index = 0; index < labels.length; index++) {
      const label = await box(labels[index]);
      await sweep({ x: label.x + 1, y: label.y + label.height / 2 }, { x: label.x + label.width - 1, y: label.y + label.height / 2 });
      await page.waitForFunction(async (count) => {
        const snapshot = await window.snapshotRef.current();
        return snapshot?.fields.find(f => f.type === 'repeat')?.columns?.length === count;
      }, index + 1);
      await page.getByLabel("Nhãn trên form", { exact: true }).fill(labels[index]);
    }
    await assertOutline();
    await page.mouse.move(1550, 1000);
    await page.screenshot({ path: `${out}/children.png`, fullPage: true });
    for (const zoom of [75, 125, 100]) {
      await page.evaluate(percent => window.__kltnSuperdoc.setZoom(percent), zoom);
      await page.waitForFunction(percent => {
        const page = document.querySelector('.superdoc-page');
        return Math.abs(page.getBoundingClientRect().width / page.offsetWidth - percent / 100) < 0.02;
      }, zoom);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await assertOutline();
    }
    await page.setViewportSize({ width: 1400, height: 1000 });
    await assertOutline();
    await page.setViewportSize({ width: 1600, height: 1100 });
    const saved = await page.evaluate(async () => {
      const snapshot = await window.snapshotRef.current();
      return {fields:snapshot.fields, bytes:[...new Uint8Array(await snapshot.docx.arrayBuffer())]};
    });
    const group = saved.fields.find(f => f.type === 'repeat');
    assert.equal(saved.fields.length, 1, 'children stay inside the group configuration');
    assert.equal(group.columns.length, 6);
    assert.deepEqual(group.columns.map(f => f.label), labels);
    await writeFile(`${out}/group-with-children.docx`, Buffer.from(saved.bytes));
    const documentXml = new PizZip(Buffer.from(saved.bytes)).file('word/document.xml').asText();
    assert.ok(documentXml.includes('kltn:repeat:'));
    assert.ok(documentXml.includes('Sáng kiến 1:'));
    assert.ok(documentXml.includes('hiệu quả đạt được so với'));
    await page.evaluate(async bytes => {
      const {SuperDocAdapter}=await import('/src/features/templateEditorV3/superDocAdapter.ts');
      await new SuperDocAdapter(window.__kltnSuperdoc).replaceDocument(new File([new Uint8Array(bytes)], 'reopened.docx', {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
    }, saved.bytes);
    await page.waitForFunction(() => document.querySelectorAll('.superdoc-structured-content-inline[data-sdt-tag]:not([data-sdt-tag^="kltn:repeat:"])').length >= 6);
    await assertOutline();
    await page.screenshot({ path: `${out}/reopened.png`, fullPage: true });
    const staticParagraphs = (xml, removeVariables) => page.evaluate(({ xml, removeVariables }) => {
      const w = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (removeVariables) for (const sdt of [...doc.getElementsByTagNameNS(w, 'sdt')].reverse()) {
        const tag = [...sdt.children].find(el => el.localName === 'sdtPr')?.getElementsByTagNameNS(w, 'tag')[0]?.getAttributeNS(w, 'val');
        if (tag?.startsWith('kltn:') && !tag.startsWith('kltn:repeat:')) sdt.remove();
      }
      return [...doc.getElementsByTagNameNS(w, 'p')].map(p => ({
        text: [...p.getElementsByTagNameNS(w, 't')].map(t => t.textContent).join(''),
        italicRuns: p.getElementsByTagNameNS(w, 'i').length,
        boldRuns: p.getElementsByTagNameNS(w, 'b').length,
      }));
    }, { xml, removeVariables });
    const expectedStatic = await staticParagraphs(documentXml, true);
    await page.getByRole('button', { name: 'Xóa nhóm', exact: true }).click();
    await page.getByRole('button', {name:'Tất cả 0', exact:true}).waitFor();
    await page.waitForFunction(() => !document.querySelector('[data-repeat-group-outline]'));
    const deletedBytes = await page.evaluate(async () => [...new Uint8Array(await (await window.snapshotRef.current()).docx.arrayBuffer())]);
    const deletedXml = new PizZip(Buffer.from(deletedBytes)).file('word/document.xml').asText();
    assert.deepEqual(await staticParagraphs(deletedXml, false), expectedStatic, 'deleting a group must preserve every fixed paragraph and its formatting');
    assert.ok(!deletedXml.includes('kltn:'), 'remove group and all child variables');
    await writeFile(`${out}/group-deleted.docx`, Buffer.from(deletedBytes));
    await page.keyboard.press('Control+z');
    await page.getByRole('button', {name:`Sửa biến ${group.name}`, exact:true}).waitFor();
    await page.waitForFunction(() => ![...document.querySelectorAll('[role="status"]')].some(el => /^Đang/.test(el.textContent ?? '')));
    const restored = await page.evaluate(async () => (await window.snapshotRef.current()).fields);
    assert.deepEqual(restored, saved.fields, 'one Ctrl+Z restores the complete field configuration');
    await page.waitForFunction(() => document.querySelectorAll('[data-repeat-group-outline]').length === 1);
    await assertOutline();
    await page.keyboard.press('Control+y');
    await page.getByRole('button', {name:'Tất cả 0', exact:true}).waitFor();
    await page.waitForFunction(() => !document.querySelector('[data-repeat-group-outline]'));
    console.log('PASS: single outer outline, six real nested sweeps, zoom, resize, DOCX reopen; deleting group preserves fixed text and formatting; single Ctrl+Z/Ctrl+Y restores/removes group and child schema');
  } finally {
    await browser?.close();
    await server.close();
  }
}
