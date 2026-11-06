import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { readdir } from 'node:fs/promises';

// A temporary test server for module loading; no editor service is deployed.
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, optimizeDeps: { include: ['jszip','docx-preview'] }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${address.port}/tests/docx-scan/browser.html`);
  await page.waitForFunction(() => window.docxScanner !== undefined);
  await page.addStyleTag({content:'table{width:3px!important}p{font-size:8px!important;font-family:monospace!important}'});
  const fixtures = (await readdir('fixtures/docx')).filter(n => n.endsWith('.docx'));
  fixtures.push(...['mau01','mau02','mau03'].map(n => `source/${n}.docx`));
  for (const fixture of fixtures) {
    const result = await page.evaluate(async name => {
      const { scanDocx, compileDocx } = window.docxScanner;
      const source = await (await fetch('/fixtures/docx/' + name)).blob();
      const scan = await scanDocx(source);
      const compiled = await compileDocx(scan.source, scan.candidates);
      const roundtrip = await scanDocx(compiled);
      const golden = await (await fetch('/fixtures/docx/' + name.replace('.docx','.golden.json'))).json();
      const render = async blob => {
        const iframe=document.createElement('iframe');iframe.style.width='1100px';iframe.style.height='600px';iframe.sandbox='allow-same-origin';
        const ready=new Promise(resolve=>{iframe.onload=resolve;});iframe.srcdoc='<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>';document.body.append(iframe);await ready;
        const container=iframe.contentDocument.createElement('div');iframe.contentDocument.body.append(container);
        await window.renderDocx(await blob.arrayBuffer(),container,undefined,{ignoreWidth:false,ignoreHeight:false,ignoreFonts:false,breakPages:true,ignoreLastRenderedPageBreak:false,renderHeaders:true,renderFooters:true});
        const pages=container.querySelectorAll('section.docx').length;
        const cells=[...container.querySelectorAll('table:first-of-type tr:first-child td')].slice(0,2).map(cell=>({width:cell.getBoundingClientRect().width,font:iframe.contentWindow.getComputedStyle(cell.querySelector('p')??cell).fontFamily}));
        iframe.remove();return {pages,cells};
      };
      const originalPreview=await render(source),compiledPreview=await render(compiled);
      return {
        actual: scan.candidates.map(c => ({name:c.field.name,type:c.field.type,detector:c.detector})),
        golden,
        names: scan.candidates.map(c => c.field.name).sort(),
        compiledNames: roundtrip.candidates.filter(c => c.detector === 'marker').map(c => c.field.name).sort(),
        mime: compiled.type,
        originalPreview,compiledPreview,
      };
    }, fixture);
    assert.deepEqual(result.actual, result.golden, fixture);
    assert.deepEqual(result.compiledNames, result.names, fixture);
    assert.equal(result.mime, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    assert.ok(result.originalPreview.pages>0 && result.compiledPreview.pages>0,fixture+' must render original and compiled DOCX');
    if(fixture.startsWith('source/')) {
      assert.deepEqual(result.compiledPreview.cells,result.originalPreview.cells,fixture+' must preserve header cell width and font despite hostile host CSS');
      assert.ok(result.compiledPreview.cells.every(c=>c.width>3),fixture+' document CSS must be isolated');
    }
    console.log(`PASS ${fixture}: ${result.names.length} fields; browser scan/compile/scan + isolated original/compiled preview`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
