const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = `${process.env.EDITOR_TEST_URL || 'http://127.0.0.1:5191'}/tests/fixtures/signature-editor.html`;
    await page.goto(url);
    await page.locator('.docx-preview [data-field-id="tac_gia"]').waitFor();
    await page.waitForTimeout(600);
    const documentBox = locator => locator.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const root = el.closest('.docx-preview').getBoundingClientRect();
      return { x: rect.left - root.left, y: rect.top - root.top, width: rect.width, height: rect.height };
    });
    for (const id of ['don_vi', 'tac_gia', 'don_vi', 'tac_gia']) {
      const badge = page.locator(`.docx-preview [data-field-id="${id}"]`).first();
      const before = await badge.boundingBox();
      await page.mouse.move(before.x + 70, before.y + 50);
      await page.mouse.down();
      await page.mouse.move(before.x + 90, before.y + 130, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(700);
      const after = await badge.boundingBox();
      assert.ok(Math.abs(after.y - before.y - 80) < 5, `${id} must retain vertical drop position: ${JSON.stringify({before, after})}`);
      assert.ok(Math.abs(after.x - before.x - 20) < 5, `${id} must retain horizontal drop position`);
      assert.equal(await badge.evaluate(el => getComputedStyle(el).position), 'absolute');
    }
    const beforeSave = await documentBox(page.locator('.docx-preview [data-field-id="tac_gia"]'));
    await page.locator('.docx-preview [data-field-id="tac_gia"]').click();
    await page.getByRole('button', { name: 'Lưu cấu hình', exact: true }).click();
    await page.waitForTimeout(800);
    const saved = await documentBox(page.locator('.docx-preview [data-field-id="tac_gia"]'));
    assert.ok(Math.abs(saved.x - beforeSave.x) < 2 && Math.abs(saved.y - beforeSave.y) < 2, `Saving configuration must not move a signature: ${JSON.stringify({beforeSave, saved, fields: await page.evaluate(() => localStorage.getItem('signature-fields'))})}`);
    await page.reload();
    await page.locator('.docx-preview [data-field-id="tac_gia"]').waitFor();
    await page.waitForTimeout(700);
    const restored = await documentBox(page.locator('.docx-preview [data-field-id="tac_gia"]'));
    assert.ok(Math.abs(restored.x - saved.x) < 2 && Math.abs(restored.y - saved.y) < 2, 'Reload must restore saved signature position');
    await page.locator('.docx-preview > p').first().evaluate(paragraph => {
      paragraph.style.minHeight = `${paragraph.getBoundingClientRect().height + 100}px`;
      paragraph.dispatchEvent(new InputEvent('input', { bubbles: true }));
    });
    await page.waitForTimeout(800);
    const afterGrowth = await documentBox(page.locator('.docx-preview [data-field-id="tac_gia"]'));
    assert.ok(Math.abs(afterGrowth.y - restored.y - 100) < 3, 'Signature must move with content inserted above its anchor');
    const freeBadge = page.locator('.docx-preview [data-field-id="don_vi"]');
    await freeBadge.scrollIntoViewIfNeeded();
    const freeStart = await freeBadge.boundingBox();
    const pageRoot = await page.locator('.docx-preview').boundingBox();
    await page.mouse.move(freeStart.x + 50, freeStart.y + 40);
    await page.mouse.down();
    await page.mouse.move(pageRoot.x + 150, pageRoot.y + 120, { steps: 15 });
    await page.mouse.up();
    await page.waitForTimeout(700);
    const freeEnd = await documentBox(freeBadge);
    assert.ok(Math.abs(freeEnd.x - 100) < 3 && Math.abs(freeEnd.y - 80) < 3, 'Signature must also move freely outside the signature table');
    assert.deepEqual(errors, []);
    console.log('PASS: two signatures moved twice each; configuration saved; positions restored after reload.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
