/**
 * Đổi một điểm trên các trang do SuperDoc vẽ thành điểm văn bản của Document API (id đoạn + offset ký tự + story),
 * dùng để thả biến đang kéo vào đúng chỗ nhả chuột.
 *
 * SuperDoc vẽ mỗi dòng của đoạn trong một phần tử mang `data-source-node-id` (= blockId của Document API) và
 * `data-layout-story` ("body", "textbox:tb0"…). Offset chỉ đếm chữ của chính đoạn, nên bỏ qua phần trang trí được vẽ:
 * dấu đầu dòng ("-", "1."), tab sau dấu đầu dòng, chữ giữ chỗ của đoạn rỗng, nhãn control.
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

/** "body" → story thân văn bản; "textbox:tb0" → hộp văn bản đó. Story khác (header, footer, ghi chú) không thả vào được. */
export function storyOf(attr: string | null | undefined): TextPoint["story"] | null {
  if (!attr || attr === "body") return { kind: "story", storyType: "body" };
  const textbox = /^textbox:(.+)$/.exec(attr);
  return textbox ? { kind: "story", storyType: "textbox", textboxId: textbox[1] } : null;
}

/** Mảnh của một đoạn (dấu đầu dòng cũng mang data-source-node-id: bỏ qua). */
function paragraphOf(el: Element | null): HTMLElement | null {
  let host = el?.closest<HTMLElement>("[data-source-node-id]") ?? null;
  while (host && host.closest(".superdoc-list-marker"))
    host = host.parentElement?.closest<HTMLElement>("[data-source-node-id]") ?? null;
  return host;
}

/** Các text node của chữ thuộc đoạn, qua mọi mảnh đoạn bị tách (ngắt trang), theo thứ tự. */
function textNodes(blockId: string, root: ParentNode): Text[] {
  const out: Text[] = [];
  const selector = `[data-source-node-id="${CSS.escape(blockId)}"]`;
  for (const host of root.querySelectorAll<HTMLElement>(selector)) {
    if (host.closest(NOT_TEXT) || host.parentElement?.closest(selector)) continue; // dấu đầu dòng / bản lồng trùng
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest(NOT_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  }
  return out;
}

/** Dòng đã vẽ ngay dưới (hoặc ngang hàng) điểm, khi điểm không nằm trên ký tự nào. */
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

/** Điểm văn bản (đoạn + offset + story) tại tọa độ màn hình; null nếu không trúng đoạn nào của thân văn bản / hộp chữ. */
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
  // Điểm nằm cạnh chữ của dòng (thụt lề, dòng căn giữa, sau từ cuối, đoạn rỗng):
  // đầu dòng nếu ở bên trái ký tự đầu, còn lại là cuối dòng.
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
