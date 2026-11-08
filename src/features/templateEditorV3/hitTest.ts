/**
 * Maps a point on the pages painted by SuperDoc to a Document API text point (paragraph id + character offset),
 * used to drop a dragged variable where the mouse is released.
 *
 * SuperDoc paints every paragraph line inside an element carrying `data-source-node-id` (= Document API blockId);
 * offsets count the paragraph's visible text, so the hit offset is the length of the painted text of that paragraph
 * before the caret position the browser reports for the point.
 */
export interface TextPoint { blockId: string; offset: number }

const LABEL = ".superdoc-structured-content-inline__label";

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const pos = doc.caretPositionFromPoint?.(x, y);
  if (pos) return { node: pos.offsetNode, offset: pos.offset };
  const range = doc.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

/** Element of one paragraph's painted line(s); table cells paint their paragraphs with the same attribute. */
function paragraphOf(el: Element | null): HTMLElement | null {
  return el?.closest<HTMLElement>("[data-source-node-id]") ?? null;
}

/** Visible text nodes of a paragraph across every fragment it was split into (page breaks), in order. */
function textNodes(blockId: string, root: ParentNode): Text[] {
  const out: Text[] = [];
  for (const host of root.querySelectorAll<HTMLElement>(`[data-source-node-id="${CSS.escape(blockId)}"]`)) {
    if (host.parentElement?.closest(`[data-source-node-id="${CSS.escape(blockId)}"]`)) continue; // nested duplicate
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest(LABEL) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  }
  return out;
}

export function textPointAt(x: number, y: number, root: ParentNode = document): TextPoint | null {
  const caret = caretAt(x, y);
  if (!caret) return null;
  const el = caret.node.nodeType === Node.TEXT_NODE ? caret.node.parentElement : (caret.node as Element);
  if (el?.closest(LABEL)) return null;
  const para = paragraphOf(el);
  const blockId = para?.getAttribute("data-source-node-id");
  if (!para || !blockId) return null;
  const nodes = textNodes(blockId, root);
  let offset = 0;
  if (caret.node.nodeType === Node.TEXT_NODE) {
    for (const n of nodes) {
      if (n === caret.node) return { blockId, offset: offset + caret.offset };
      offset += n.data.length;
    }
  }
  // the point is on the paragraph but not on text (end of line, empty paragraph): put it after the line's text
  const line = el?.closest(".superdoc-line") ?? para;
  for (const n of nodes) {
    if (!line.contains(n) && !(line.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING)) break;
    offset += n.data.length;
  }
  return { blockId, offset };
}
