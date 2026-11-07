import type { FieldCandidate, LoadedDocx, SourceBinding } from "./types";
import { atPath, descendants, detectSignatureAlignment, elementPath, isW, loadDocx, paragraphText, W } from "./xml";
import { FIELD_NAME, slug, uniqueName } from "./markers";
import { inferType } from "./infer";

export interface VisualParagraph { part: string; path: number[]; text: string }
export interface VisualPoint { part: string; paragraphPath: number[]; offset: number; placement?: "afterParagraph" }
export interface VisualSelection { start: VisualPoint; end: VisualPoint; text: string }
export interface VisualOccurrence { fieldId: string; bindingIndex: number }
export const paragraphKey = (part: string, path: number[]) => part + ":" + path.join("/");
/** Existing valid keys are case-sensitive and must survive focus/blur unchanged. */
export const configuredName = (name: string, used: Set<string>) => uniqueName(FIELD_NAME.test(name) ? name : slug(name), used);

/** These bookmarks exist ONLY in a render copy. Never pass this Blob to storage/compiler. */
export async function visualPreviewSource(source: LoadedDocx) {
  const copy = await loadDocx(await source.zip.generateAsync({ type: "uint8array" }));
  const paragraphs = new Map<string, VisualParagraph>();
  const prefix = "_kltn_view_" + crypto.randomUUID().replaceAll("-", "").slice(0, 8) + "_";
  for (const [part, doc] of copy.docs) {
    const records = descendants(doc.documentElement, "p").map(p => ({ p, path: elementPath(p), text: paragraphText(p).text }));
    for (const { p, path, text } of records) {
      const name = prefix + paragraphs.size;
      const start = doc.createElementNS(W, "w:bookmarkStart");
      start.setAttributeNS(W, "w:id", String(1000000000 + paragraphs.size));
      start.setAttributeNS(W, "w:name", name);
      const end = doc.createElementNS(W, "w:bookmarkEnd");
      end.setAttributeNS(W, "w:id", String(1000000000 + paragraphs.size));
      const before = Array.from(p.children).find(el => !isW(el, "pPr")) ?? null;
      p.insertBefore(start, before); p.insertBefore(end, before);
      paragraphs.set(name, { part, path, text });
    }
    copy.zip.file(part, new XMLSerializer().serializeToString(doc));
  }
  return { bytes: await copy.zip.generateAsync({ type: "uint8array" }), paragraphs };
}

export function selectionLabel(text: string): string {
  return text.trim().replace(/^(?:(?:\d+(?:\.\d+)*[.)]?)|(?:[IVXLCDM]+[.)])|(?:[a-zA-Z][.)]))\s+/u, "")
    .replace(/[:：\s]+$/u, "").trim();
}

export function pointBinding(source: LoadedDocx, point: VisualPoint): SourceBinding {
  const doc = source.docs.get(point.part);
  if (!doc) throw new Error("Không tìm thấy phần tài liệu được chọn.");
  const p = atPath(doc, point.paragraphPath);
  if (!isW(p, "p")) throw new Error("Điểm neo phải nằm trong đoạn văn Word.");
  const text = paragraphText(p).text;
  if (!Number.isInteger(point.offset) || point.offset < 0 || point.offset > text.length) throw new Error("Offset vùng chọn không khớp tài liệu gốc.");
  return { part: point.part, paragraphPath: [...point.paragraphPath], from: point.offset, to: point.offset, expectedText: "", ...(point.placement ? { placement: point.placement } : {}) };
}

export function candidateFromSelection(source: LoadedDocx, selection: VisualSelection, fields: FieldCandidate[]): FieldCandidate {
  if (paragraphKey(selection.start.part, selection.start.paragraphPath) !== paragraphKey(selection.end.part, selection.end.paragraphPath))
    throw new Error("Hãy chọn cụm chữ trong cùng một đoạn hoặc ô bảng.");
  const binding = pointBinding(source, selection.end);
  const doc = source.docs.get(binding.part)!;
  const text = paragraphText(atPath(doc, binding.paragraphPath)).text;
  if (selection.start.offset >= selection.end.offset || text.slice(selection.start.offset, selection.end.offset).trim() !== selection.text.trim())
    throw new Error("Vùng chọn không khớp chữ trong Word; vui lòng chọn lại.");
  const label = selectionLabel(selection.text);
  if (!label) throw new Error("Hãy chọn cụm chữ có tên trường.");
  const type = inferType(label);
  return { id: crypto.randomUUID(), sourceHash: source.sourceHash, detector: "selection", context: selection.text,
    field: { name: uniqueName(slug(label), new Set(fields.map(f => f.field.name))), label, type, confidence: 1 },
    bindings: [{ ...binding, markerKind: ["signature", "image"].includes(type) ? "signature" : "value" }], requiresConfirmation: false };
}

export function moveOccurrence(source: LoadedDocx, fields: FieldCandidate[], occurrence: VisualOccurrence, point: VisualPoint): FieldCandidate[] {
  const candidate = fields.find(f => f.id === occurrence.fieldId);
  const old = candidate?.bindings[occurrence.bindingIndex];
  if (!candidate || !old) throw new Error("Biến đã thay đổi; vui lòng chọn lại.");
  if (candidate.field.type === "table") throw new Error("Biến bảng cần giữ các marker trong hàng mẫu. Chọn lại cấu trúc bảng thay vì kéo riêng một marker.");

  // VỚI CHỮ KÝ / ẢNH:
  // Tuyệt đối không cho phép inline vào giữa dòng chữ!
  // Luôn bắt buộc chuyển thành afterParagraph để sinh một đoạn văn chứa chữ ký độc lập nằm dưới dòng chữ.
  const isSigOrImg = ["signature", "image"].includes(candidate.field.type);
  let effectivePoint = { ...point };
  let anchorForSig: Element | null = null;
  if (isSigOrImg) {
    let anchor = atPath(source.docs.get(point.part)!, point.paragraphPath);
    // Nếu kéo thả vào dòng tiêu đề (ví dụ Tác giả), tự động kiểm tra dòng kế tiếp có phải (Ký và ghi rõ họ tên)
    const isInstructionText = (t: string) => /k[ýy]|ghi_r[õo]|h[ọo]_t[êe]n|[đd][óo]ng_d[ấa]u/i.test(slug(t));
    if (anchor.nextElementSibling && isW(anchor.nextElementSibling, "p")) {
      const nextText = paragraphText(anchor.nextElementSibling).text;
      if (isInstructionText(nextText)) {
        anchor = anchor.nextElementSibling;
      }
    }
    anchorForSig = anchor;
    const targetText = paragraphText(anchor).text;
    effectivePoint = {
      ...point,
      paragraphPath: elementPath(anchor),
      offset: targetText.length,
      placement: "afterParagraph"
    };
  }

  const detectedAlign = anchorForSig ? detectSignatureAlignment(anchorForSig) : undefined;
  const next = pointBinding(source, effectivePoint);
  const targetText = paragraphText(atPath(source.docs.get(effectivePoint.part)!, effectivePoint.paragraphPath)).text.replace(/\{\{[^{}]+\}\}/g, "").trim();
  const preserveParagraph = isSigOrImg && targetText.length > 0 && !effectivePoint.placement;

  for (const f of fields) for (const [index, b] of f.bindings.entries()) {
    // Khi đang di chuyển chính biến này (cùng fieldId và cùng bindingIndex), bỏ qua kiểm tra va chạm để không bị kẹt cứng!
    if (f.id === candidate.id && index === occurrence.bindingIndex) continue;
    if (b.placement !== next.placement) continue;
    if (paragraphKey(b.part, b.paragraphPath) === paragraphKey(next.part, next.paragraphPath)
      && (next.from > b.from && next.from < b.to || b.from === b.to && b.from === next.from))
      throw new Error("Vị trí thả đang thuộc một biến khác. Hãy thả cạnh biến hoặc sang đoạn/ô khác.");
  }

  return fields.map(f => f.id === candidate.id ? {
    ...f,
    field: isSigOrImg && detectedAlign
      ? { ...f.field, signature: { ...(f.field.signature ?? { widthPt: 90 }), align: detectedAlign } }
      : (preserveParagraph ? { ...f.field, signature: { ...f.field.signature, align: undefined } } : f.field),
    requiresConfirmation: false,
    bindings: f.bindings.map((b, index) => index === occurrence.bindingIndex
      ? { ...next, markerKind: b.markerKind, option: b.option, datePart: b.datePart, slot: isSigOrImg ? { heightPt: 40, beforePt: 4, afterPt: 4 } : b.slot } : b)
  } : f);
}
