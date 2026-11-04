/**
 * Geometry and coordinate transformation utilities for image drag-and-drop.
 * 
 * Provides pure scale-independent coordinate conversion between screen space (pixels)
 * and page-relative document space (points / pt), clamping, and snapping.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface PageRect extends Size {
  pageIndex: number;
  left: number;
  top: number;
  widthPt: number;
  heightPt: number;
}

export interface ImagePlacement {
  pageIndex: number;
  xPt: number;
  yPt: number;
}

export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;
export const A4_WIDTH_PT = 595.3;
export const A4_HEIGHT_PT = 841.9;
export const PAGE_GAP_PX = 32;
export const PAGE_STRIDE_PX = 1155; // A4_HEIGHT_PX + PAGE_GAP_PX

export const PT_TO_PX = 96 / 72; // 1.3333333333333333
export const PX_TO_PT = 72 / 96; // 0.75
export const PT_TO_EMU = 12700;
export const PX_TO_EMU = 9525;

export function ptToPx(pt: number): number {
  return pt * PT_TO_PX;
}

export function pxToPt(px: number): number {
  return px * PX_TO_PT;
}

export function ptToEmu(pt: number): number {
  return Math.round(pt * PT_TO_EMU);
}

export function pxToEmu(px: number): number {
  return Math.round(px * PX_TO_EMU);
}

/**
 * Converts screen pointer coordinates into page-relative points (pt).
 */
export function screenToPage(
  pointer: Point,
  page: PageRect,
  grab: Point = { x: 0, y: 0 }
): ImagePlacement {
  return {
    pageIndex: page.pageIndex,
    xPt: ((pointer.x - page.left - grab.x) * page.widthPt) / page.width,
    yPt: ((pointer.y - page.top - grab.y) * page.heightPt) / page.height,
  };
}

/**
 * Converts page-relative points (pt) back into screen coordinates (pixels).
 */
export function pageToScreen(position: ImagePlacement, page: PageRect): Point {
  return {
    x: page.left + (position.xPt * page.width) / page.widthPt,
    y: page.top + (position.yPt * page.height) / page.heightPt,
  };
}

/**
 * Clamps image position so the entire image remains strictly inside the target page boundaries.
 */
export function clampToPage(
  position: ImagePlacement,
  page: PageRect,
  sizePt: Size
): ImagePlacement {
  const maxX = Math.max(0, page.widthPt - sizePt.width);
  const maxY = Math.max(0, page.heightPt - sizePt.height);
  return {
    pageIndex: page.pageIndex,
    xPt: Math.max(0, Math.min(position.xPt, maxX)),
    yPt: Math.max(0, Math.min(position.yPt, maxY)),
  };
}

/**
 * Finds the nearest page from a given screen point.
 */
export function nearestPage(point: Point, pages: PageRect[]): PageRect | null {
  if (!pages || pages.length === 0) return null;
  let nearest: PageRect | null = null;
  let minDistance = Infinity;

  for (const page of pages) {
    const dx = Math.max(page.left - point.x, 0, point.x - page.left - page.width);
    const dy = Math.max(page.top - point.y, 0, point.y - page.top - page.height);
    const distance = dx * dx + dy * dy;
    if (distance < minDistance) {
      minDistance = distance;
      nearest = page;
    }
  }

  return nearest;
}

/**
 * Computes the drop position, snapping to the nearest page and clamping within page bounds.
 */
export function dropPosition(
  pointer: Point,
  pages: PageRect[],
  grabFraction: Point,
  sizePt: Size
): { page: PageRect; position: ImagePlacement; screen: Point } | null {
  const page = nearestPage(pointer, pages);
  if (!page) return null;

  const grab = {
    x: (grabFraction.x * sizePt.width * page.width) / page.widthPt,
    y: (grabFraction.y * sizePt.height * page.height) / page.heightPt,
  };

  const unclamped = screenToPage(pointer, page, grab);
  const position = clampToPage(unclamped, page, sizePt);
  const screen = pageToScreen(position, page);

  return { page, position, screen };
}

/**
 * Computes page rectangles in screen space for all pages in the editor.
 */
export function computePageRects(
  previewElement: HTMLElement,
  pageCount: number,
  scale: number
): PageRect[] {
  const pRect = previewElement.getBoundingClientRect();
  const cLeft = previewElement.clientLeft || 1;
  const cTop = previewElement.clientTop || 1;

  const count = Math.max(1, pageCount);
  const pages: PageRect[] = [];

  for (let i = 0; i < count; i++) {
    const docTop = i * PAGE_STRIDE_PX;
    const screenTop = pRect.top + (docTop + cTop) * scale;
    const screenLeft = pRect.left + cLeft * scale;
    const screenWidth = A4_WIDTH_PX * scale;
    const screenHeight = A4_HEIGHT_PX * scale;

    pages.push({
      pageIndex: i,
      left: screenLeft,
      top: screenTop,
      width: screenWidth,
      height: screenHeight,
      widthPt: A4_WIDTH_PT,
      heightPt: A4_HEIGHT_PT,
    });
  }

  return pages;
}

/**
 * Resolves which page an absolute document top coordinate belongs to based on the real DOM page breaks,
 * and computes the page-relative Y coordinate within that sheet.
 */
export function getPageForDocTop(
  previewEl?: HTMLElement | null,
  docTop: number = 0
): { pageIndex: number; yInPage: number } {
  if (!previewEl) {
    const pageIndex = Math.floor(Math.max(0, docTop) / PAGE_STRIDE_PX);
    const yInPage = Math.max(0, docTop - pageIndex * PAGE_STRIDE_PX);
    return { pageIndex, yInPage };
  }

  const breaks = Array.from(
    previewEl.querySelectorAll(".docx-page-break, [data-page-break='true']")
  ) as HTMLElement[];

  if (breaks.length === 0) {
    const pageIndex = Math.floor(Math.max(0, docTop) / PAGE_STRIDE_PX);
    const yInPage = Math.max(0, docTop - pageIndex * PAGE_STRIDE_PX);
    return { pageIndex, yInPage };
  }

  let currentPageIndex = 0;
  let currentPageStart = 0;

  for (let i = 0; i < breaks.length; i++) {
    const pb = breaks[i];
    if (docTop >= pb.offsetTop) {
      currentPageIndex = i + 1;
      currentPageStart = pb.offsetTop + pb.offsetHeight;
    } else {
      break;
    }
  }

  const yInPage = Math.max(0, docTop - currentPageStart);
  return { pageIndex: currentPageIndex, yInPage };
}

