const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const filename = path.resolve(__dirname, '../src/features/formTemplates/utils/imageDragGeometry.ts');
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const m = new Module(filename, module);
m.filename = filename;
m._compile(compiled, filename);

const {
  screenToPage,
  pageToScreen,
  clampToPage,
  nearestPage,
  dropPosition,
  computePageRects,
  ptToPx,
  pxToPt,
  ptToEmu,
  pxToEmu,
  A4_WIDTH_PX,
  A4_HEIGHT_PX,
  A4_WIDTH_PT,
  A4_HEIGHT_PT,
  PAGE_STRIDE_PX,
  getPageForDocTop,
} = m.exports;

const close = (actual, expected, tolerance = 1) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be close to ${expected} (tolerance: ${tolerance})`
  );
};

// 1. Scale-independent unit conversions
test('Unit conversions (pt <-> px <-> EMU) round-trip accurately', () => {
  assert.equal(pxToPt(96), 72);
  assert.equal(ptToPx(72), 96);
  assert.equal(ptToEmu(1), 12700);
  assert.equal(pxToEmu(1), 9525);
  close(pxToPt(ptToPx(150.5)), 150.5, 0.001);
});

// 2. Round-trip tests across scales (0.5, 1.0, 1.5), pages (0, 4), scrolls (0, 2800), and grabs (0, 17)
for (const scale of [0.5, 1.0, 1.5]) {
  for (const pageIndex of [0, 4]) {
    for (const scroll of [0, 2800]) {
      for (const grab of [{ x: 0, y: 0 }, { x: 17, y: 23 }]) {
        test(`screen/storage round-trip: scale=${scale}, page=${pageIndex}, scroll=${scroll}, grab=(${grab.x},${grab.y})`, () => {
          const page = {
            pageIndex,
            left: 80,
            top: 100 + pageIndex * PAGE_STRIDE_PX * scale - scroll,
            width: A4_WIDTH_PX * scale,
            height: A4_HEIGHT_PX * scale,
            widthPt: A4_WIDTH_PT,
            heightPt: A4_HEIGHT_PT,
          };
          const pointer = {
            x: page.left + 240 * scale + grab.x,
            y: page.top + 400 * scale + grab.y,
          };
          const stored = screenToPage(pointer, page, grab);
          assert.equal(stored.pageIndex, pageIndex);
          close(stored.xPt, (240 * scale * A4_WIDTH_PT) / page.width, 0.5);
          close(stored.yPt, (400 * scale * A4_HEIGHT_PT) / page.height, 0.5);

          const rendered = pageToScreen(stored, page);
          close(rendered.x + grab.x, pointer.x, 1);
          close(rendered.y + grab.y, pointer.y, 1);
        });
      }
    }
  }
}

// 3. Clamping within page bounds
test('clampToPage clamps within target page bounds', () => {
  const page = {
    pageIndex: 0,
    left: 0,
    top: 0,
    width: 794,
    height: 1123,
    widthPt: A4_WIDTH_PT,
    heightPt: A4_HEIGHT_PT,
  };

  // Image size 100pt x 80pt
  const sizePt = { width: 100, height: 80 };

  // Negative coordinates clamp to 0
  assert.deepEqual(
    clampToPage({ pageIndex: 0, xPt: -50, yPt: -20 }, page, sizePt),
    { pageIndex: 0, xPt: 0, yPt: 0 }
  );

  // Overflowing coordinates clamp to (pageWidth - imageWidth)
  const clampedMax = clampToPage({ pageIndex: 0, xPt: 9999, yPt: 9999 }, page, sizePt);
  assert.equal(clampedMax.xPt, A4_WIDTH_PT - 100);
  assert.equal(clampedMax.yPt, A4_HEIGHT_PT - 80);
});

// 4. Snapping outside or between page gaps to nearest page
test('nearestPage snaps drop points in page gaps or margins to closest page', () => {
  const page0 = {
    pageIndex: 0,
    left: 100,
    top: 50,
    width: 794,
    height: 1123,
    widthPt: A4_WIDTH_PT,
    heightPt: A4_HEIGHT_PT,
  };
  const page1 = {
    ...page0,
    pageIndex: 1,
    top: 50 + PAGE_STRIDE_PX, // 1205
  };

  // Pointer in gap between page 0 and page 1 (top of gap is 50 + 1123 = 1173)
  const inGapNearP1 = { x: 200, y: 1195 };
  assert.equal(nearestPage(inGapNearP1, [page0, page1]).pageIndex, 1);

  const inGapNearP0 = { x: 200, y: 1175 };
  assert.equal(nearestPage(inGapNearP0, [page0, page1]).pageIndex, 0);

  // Far outside above top snaps to page 0
  const aboveTop = { x: 200, y: -200 };
  assert.equal(nearestPage(aboveTop, [page0, page1]).pageIndex, 0);
});

// 5. Preserving grab offset
test('dropPosition preserves grab fraction accurately', () => {
  const page = {
    pageIndex: 2,
    left: 100,
    top: 200,
    width: 794,
    height: 1123,
    widthPt: A4_WIDTH_PT,
    heightPt: A4_HEIGHT_PT,
  };
  const sizePt = { width: 145.5, height: 93 }; // ~194px x 124px
  const grabFraction = { x: 0.5, y: 0.5 }; // grabbed center

  const pointer = { x: page.left + 300, y: page.top + 400 };
  const result = dropPosition(pointer, [page], grabFraction, sizePt);

  assert.ok(result);
  assert.equal(result.position.pageIndex, 2);
  // Pointer was at +300px from left. Grab was 0.5 of width.
  // Result screen X must be pointer.x - grab in px:
  const grabPxX = (0.5 * sizePt.width * page.width) / page.widthPt;
  close(result.screen.x, pointer.x - grabPxX, 1);
});

// 6. getPageForDocTop page break and offset resolution
test('getPageForDocTop resolves page index and offset with fallback', () => {
  // Null element fallback
  const res0 = getPageForDocTop(null, 250);
  assert.equal(res0.pageIndex, 0);
  assert.equal(res0.yInPage, 250);

  const resPage2 = getPageForDocTop(null, PAGE_STRIDE_PX + 180);
  assert.equal(resPage2.pageIndex, 1);
  assert.equal(resPage2.yInPage, 180);

  // Mock preview element with real DOM breaks
  const mockPreview = {
    querySelectorAll: () => [
      { offsetTop: 1123, offsetHeight: 32 }, // Break 1 separating page 0 and 1
      { offsetTop: 2278, offsetHeight: 32 }, // Break 2 separating page 1 and 2
    ],
  };

  // Coordinates on page 0
  const onP0 = getPageForDocTop(mockPreview, 400);
  assert.equal(onP0.pageIndex, 0);
  assert.equal(onP0.yInPage, 400);

  // Coordinates on page 1
  const onP1 = getPageForDocTop(mockPreview, 1123 + 32 + 250);
  assert.equal(onP1.pageIndex, 1);
  assert.equal(onP1.yInPage, 250);

  // Coordinates on page 2
  const onP2 = getPageForDocTop(mockPreview, 2278 + 32 + 100);
  assert.equal(onP2.pageIndex, 2);
  assert.equal(onP2.yInPage, 100);
});
