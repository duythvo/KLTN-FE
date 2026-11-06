import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { readdir } from 'node:fs/promises';

// A temporary test server for module loading; no editor service is deployed.
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, optimizeDeps: { include: ['jszip'] }, logLevel: 'error' });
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
      return {
        actual: scan.candidates.map(c => ({name:c.field.name,type:c.field.type,detector:c.detector})),
        golden,
        names: scan.candidates.map(c => c.field.name).sort(),
        compiledNames: roundtrip.candidates.filter(c => c.detector === 'marker').map(c => c.field.name).sort(),
        mime: compiled.type,
      };
    }, fixture);
    assert.deepEqual(result.actual, result.golden, fixture);
    assert.deepEqual(result.compiledNames, result.names, fixture);
    assert.equal(result.mime, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    console.log(`PASS ${fixture}: ${result.names.length} fields; browser scan/compile/scan`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
