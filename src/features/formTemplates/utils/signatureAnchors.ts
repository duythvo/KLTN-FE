export interface SignatureAnchor {
  anchorParagraphIndex?: number;
  anchorTableIndex?: number;
  anchorRowIndex?: number;
  anchorCellIndex?: number;
  anchorCellParagraphIndex?: number;
}

export const signatureParagraphs = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>('p, .docx-para, div[data-docx-ppr]'));

export function resolveSignatureAnchor(root: HTMLElement, config: SignatureAnchor): HTMLElement | null {
  if (typeof config.anchorTableIndex === 'number' && config.anchorTableIndex >= 0) {
    const table = root.querySelectorAll('table')[config.anchorTableIndex];
    const cell = table?.rows[config.anchorRowIndex ?? 0]?.cells[config.anchorCellIndex ?? 0];
    return cell ? signatureParagraphs(cell)[config.anchorCellParagraphIndex ?? 0] ?? cell : null;
  }
  return signatureParagraphs(root).filter(p => !p.closest('table'))[config.anchorParagraphIndex ?? 0] ?? null;
}

export function inferSignatureCellAnchor(root: HTMLElement, badge: HTMLElement) {
  const rootRect = root.getBoundingClientRect();
  const scale = rootRect.width / root.offsetWidth || 1;
  const badgeRect = badge.getBoundingClientRect();
  const center = badgeRect.left + badgeRect.width / 2;
  const cells = Array.from(root.querySelectorAll<HTMLTableCellElement>('td, th'));
  const cell = cells.find(candidate => {
    const rect = candidate.getBoundingClientRect();
    return center >= rect.left && center <= rect.right
      && badgeRect.top >= rect.top - 120 * scale && badgeRect.top <= rect.bottom + 120 * scale;
  });
  const table = cell?.closest('table');
  if (!cell || !table) return null;
  const paragraphs = signatureParagraphs(cell);
  const paragraph = paragraphs.reduce<HTMLElement | null>((nearest, current) =>
    !nearest || Math.abs(current.getBoundingClientRect().top - badgeRect.top) < Math.abs(nearest.getBoundingClientRect().top - badgeRect.top)
      ? current : nearest, null);
  if (!paragraph) return null;
  const paraOffsetY = (badgeRect.top - paragraph.getBoundingClientRect().top) / scale;
  return {
    anchorTableIndex: Array.from(root.querySelectorAll('table')).indexOf(table),
    anchorRowIndex: (cell.parentElement as HTMLTableRowElement).rowIndex,
    anchorCellIndex: cell.cellIndex,
    anchorCellParagraphIndex: paragraphs.indexOf(paragraph),
    anchorOffsetXPt: (badgeRect.left - paragraph.getBoundingClientRect().left) / scale * 0.75,
    anchorParagraphIndex: 0,
    relativeTo: 'paragraph',
    paraOffsetY,
    paraOffsetYPt: paraOffsetY * 0.75,
  };
}
