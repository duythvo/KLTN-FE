/**
 * Maps a point on the pages painted by SuperDoc to a Document API text point (paragraph id + character offset +
 * story), used to drop a dragged variable where the mouse is released.
 *
 * SuperDoc paints every paragraph line inside an element carrying `data-source-node-id` (= Document API blockId) and
 * `data-layout-story` ("body", "textbox:tb0"…). Offsets count the paragraph's own text, so painted decorations are
 * skipped: list markers ("-", "1."), the tab after a marker, the placeholder of an empty paragraph, control labels.
 */
export interface TextPoint {
  blockId: string;
  offset: number;
  story: { kind: "story"; storyType: string; textboxId?: string };
}

const NOT_TEXT = [
  ".superdoc-structured-content-inline__label",
  ".superdoc-list-marker",
  ".superdoc-marker-suffix-tab",
  ".superdoc-empty-run",
].join(",");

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

/** "body" → body story; "textbox:tb0" → that text box. Other stories (header, footer, notes) are not drop targets. */
export function storyOf(attr: string | null | undefined): TextPoint["story"] | null {
  if (!attr || attr === "body") return { kind: "story", storyType: "body" };
  const textbox = /^textbox:(.+)$/.exec(attr);
  return textbox ? { kind: "story", storyType: "textbox", textboxId: textbox[1] } : null;
}

/** The fragment of one paragraph (list markers also carry data-source-node-id: skip them). */
function paragraphOf(el: Element | null): HTMLElement | null {
  let host = el?.closest<HTMLElement>("[data-source-node-id]") ?? null;
  while (host && host.closest(".superdoc-list-marker"))
    host = host.parentElement?.closest<HTMLElement>("[data-source-node-id]") ?? null;
  return host;
}

/** Text nodes of the paragraph's own text, across every fragment it was split into (page breaks), in order. */
function textNodes(blockId: string, root: ParentNode): Text[] {
  const out: Text[] = [];
  const selector = `[data-source-node-id="${CSS.escape(blockId)}"]`;
  for (const host of root.querySelectorAll<HTMLElement>(selector)) {
    if (host.closest(NOT_TEXT) || host.parentElement?.closest(selector)) continue; // marker / nested duplicate
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest(NOT_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  }
  return out;
}

/** The painted line under (or vertically level with) the point, when the point is not on a character. */
function lineAt(x: number, y: number): HTMLElement | null {
  const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>(".superdoc-line");
  if (hit) return hit;
  const page = document.elementFromPoint(x, y)?.closest(".superdoc-page");
  if (!page) return null;
  let best: HTMLElement | null = null,
    bestDx = Infinity;
  for (const line of page.querySelectorAll<HTMLElement>(".superdoc-line")) {
    const b = line.getBoundingClientRect();
    if (y < b.top || y > b.bottom) continue;
    const dx = x < b.left ? b.left - x : x > b.right ? x - b.right : 0;
    if (dx < bestDx) {
      best = line;
      bestDx = dx;
    }
  }
  return best;
}

export function textPointAt(x: number, y: number, root: ParentNode = document): TextPoint | null {
  const caret = caretAt(x, y);
  const caretEl = caret
    ? caret.node.nodeType === Node.TEXT_NODE
      ? caret.node.parentElement
      : (caret.node as Element)
    : null;
  const onText =
    !!caret &&
    caret.node.nodeType === Node.TEXT_NODE &&
    !caretEl?.closest(NOT_TEXT) &&
    !!caretEl?.closest(".superdoc-line");
  const line = onText ? caretEl!.closest<HTMLElement>(".superdoc-line") : lineAt(x, y);
  const para = paragraphOf(onText ? caretEl : line);
  const blockId = para?.getAttribute("data-source-node-id");
  const story = storyOf(para?.closest("[data-layout-story]")?.getAttribute("data-layout-story"));
  if (!para || !blockId || !story) return null;
  const nodes = textNodes(blockId, root);
  let offset = 0;
  if (onText) {
    for (const n of nodes) {
      if (n === caret!.node) return { blockId, offset: offset + caret!.offset, story };
      offset += n.data.length;
    }
  }
  // Point beside the text of a line (indent, centred line, after the last word, empty paragraph):
  // start of the line when left of its first character, end of the line otherwise.
  const inLine = line ? nodes.filter((n) => line.contains(n)) : [];
  if (!inLine.length) return { blockId, offset: 0, story };
  const first = inLine[0];
  const range = document.createRange();
  range.selectNodeContents(first);
  const leftOfText = x < range.getBoundingClientRect().left;
  for (const n of nodes) {
    if (leftOfText && n === first) break;
    offset += n.data.length;
    if (!leftOfText && n === inLine[inLine.length - 1]) break;
  }
  return { blockId, offset, story };
}
