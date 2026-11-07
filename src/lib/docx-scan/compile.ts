import type { FieldCandidate, LoadedDocx, SourceBinding } from "./types";
import { W, atPath, descendants, elementPath, insertInEmptyParagraph, isW, loadDocx, paragraphText, replaceRange } from "./xml";
import { FIELD_NAME, markerFor } from "./markers";
import { scanLoadedDocx } from "./scan";
import { paragraphHandwriting, uncoveredHandwriting } from "./handwriting";
import { applySlotProperties } from "./signatureSlots";

interface Edit { binding: SourceBinding; value: string; fieldId: string }
const samePath = (a: Pick<SourceBinding,"part"|"paragraphPath">, b: Pick<SourceBinding,"part"|"paragraphPath">) => a.part === b.part && a.paragraphPath.join("/") === b.paragraphPath.join("/");
const rank = (binding: SourceBinding) => binding.markerKind === "tableStart" ? 0 : binding.markerKind === "tableEnd" ? 2 : 1;

function markerBinding(candidate: FieldCandidate, b: SourceBinding): SourceBinding {
  if (candidate.field.type === "signature" || candidate.field.type === "image") return { ...b, markerKind: "signature", column: undefined };
  if (b.markerKind === "signature") return { ...b, markerKind: "value" };
  if (b.markerKind === "date" && candidate.field.type !== "date") return { ...b, markerKind: "value", datePart: undefined };
  if (b.markerKind === "check" && !["checkbox", "radio", "select"].includes(candidate.field.type)) return { ...b, markerKind: "value", option: undefined };
  return b;
}

/** Compiles from source bytes on every call. The original ZIP and its XML DOM are never mutated. */
export async function compileDocx(source: LoadedDocx, confirmedFields: FieldCandidate[], options: { cleanHandwriting?:boolean } = {}): Promise<Blob> {
  const names = new Set<string>();
  const ids = new Set<string>();
  const edits: Edit[] = [];
  for (const candidate of confirmedFields) {
    const { field } = candidate;
    if (candidate.sourceHash !== source.sourceHash) throw new Error("Ứng viên thuộc file gốc khác; hãy quét lại DOCX.");
    if (!FIELD_NAME.test(field.name) || names.has(field.name)) throw new Error(`Tên biến không hợp lệ hoặc trùng: ${field.name}`);
    if (ids.has(candidate.id) || !candidate.bindings.length) throw new Error(`Ứng viên không hợp lệ: ${candidate.id}`);
    ids.add(candidate.id);
    names.add(field.name);
    if (field.type === "table") {
      if (!field.columns?.length || field.columns.some(c => !FIELD_NAME.test(c.name)) || new Set(field.columns.map(c => c.name)).size !== field.columns.length)
        throw new Error(`Cấu hình cột không hợp lệ: ${field.name}`);
      const starts = candidate.bindings.filter(b => b.markerKind === "tableStart");
      const ends = candidate.bindings.filter(b => b.markerKind === "tableEnd");
      if (starts.length !== 1 || ends.length !== 1 || starts[0].part !== ends[0].part) throw new Error(`Thiếu hoặc trùng marker biên bảng: ${field.name}`);
      const doc = source.docs.get(starts[0].part);
      if (!doc) throw new Error("Không tìm thấy XML part của bảng.");
      const rowOf = (b: SourceBinding) => {
        let el: Element | null = atPath(doc, b.paragraphPath);
        while (el && !isW(el, "tr")) el = el.parentElement;
        return el;
      };
      const row = rowOf(starts[0]);
      if (!row || candidate.bindings.some(b => b.part !== starts[0].part || rowOf(b) !== row)) throw new Error(`Marker bảng phải cùng một hàng mẫu: ${field.name}`);
      if (descendants(row, "tbl").length) throw new Error(`Hàng lặp chứa bảng lồng chưa được hỗ trợ: ${field.name}`);
      if (descendants(row, "vMerge").length) throw new Error(`Hàng lặp gộp dọc cần được duyệt lại: ${field.name}`);
      if (candidate.bindings.some(b => b.column && !field.columns!.some(c => c.name === b.column))) throw new Error(`Marker cột không khớp schema: ${field.name}`);
      if (field.columns.some(c => !candidate.bindings.some(b => b.column === c.name))) throw new Error(`Cột không có marker: ${field.name}`);
    }
    for (const original of candidate.bindings) {
      const b = markerBinding(candidate, original);
      if (b.option && !FIELD_NAME.test(b.option)) throw new Error("Tên lựa chọn không hợp lệ.");
      edits.push({ binding: b, value: markerFor(field.name, b), fieldId: candidate.id });
    }
  }

  // Ignoring an existing marker removes the placeholder; ignoring a heuristic leaves
  // the original text untouched. Backend must never receive undeclared markers.
  for (const original of scanLoadedDocx(source).candidates.filter(c => c.detector === "marker")) {
    for (const b of original.bindings) {
      if (!edits.some(e => samePath(e.binding, b) && e.binding.from === b.from && e.binding.to === b.to)) edits.push({ binding: b, value: "", fieldId: original.id });
    }
  }
  if(options.cleanHandwriting)for(const [part,doc]of source.docs)for(const p of descendants(doc.documentElement,"p")) {
    const path=elementPath(p);
    const reference={part,paragraphPath:path};
    const occupied=edits.filter(e=>samePath(e.binding,reference)&&!e.binding.placement).map(e=>e.binding);
    const text=paragraphText(p).text;
    for(const range of uncoveredHandwriting(paragraphHandwriting(p),occupied))edits.push({fieldId:"cleanup",value:"",binding:{part,paragraphPath:path,...range,expectedText:text.slice(range.from,range.to)}});
  }
  const working = await loadDocx(await source.zip.generateAsync({ type: "uint8array" }));
  const groups = new Map<string, Edit[]>();
  const targets = new Map<string, Element>();
  const removeDrawings = new Set<Element>();
  for (const edit of edits) {
    const { binding: b } = edit;
    const doc = working.docs.get(b.part);
    if (!doc) throw new Error(`Không tìm thấy XML part: ${b.part}`);
    const p = atPath(doc, b.paragraphPath);
    if (!isW(p, "p")) throw new Error("Vị trí marker phải là đoạn văn Word.");
    if(b.removeDrawingPath){const drawing=atPath(doc,b.removeDrawingPath);if(!p.contains(drawing)||!isW(drawing,"drawing")&&!isW(drawing,"pict"))throw new Error("Ảnh cần thay không thuộc đoạn văn đã chọn.");removeDrawings.add(drawing);}
    const text = paragraphText(p).text;
    if (b.placement === "afterParagraph" && (b.from !== b.to || b.expectedText !== "")) throw new Error("Slot mới phải là một vị trí chèn, không phải vùng văn bản.");
    if (b.from < 0 || b.to < b.from || b.to > text.length || text.slice(b.from, b.to) !== b.expectedText) throw new Error("Nội dung nguồn đã thay đổi; hãy quét lại trước khi biên dịch.");
    const key = b.part + ":" + b.paragraphPath.join("/") + ":" + (b.placement ?? "text");
    targets.set(key, p);
    const group = groups.get(key) ?? [];
    for (const prev of group) {
      const a = prev.binding;
      const overlap = b.from < a.to && b.to > a.from;
      const sameInsertion = b.from === b.to && a.from === a.to && a.from === b.from;
      const insertionInside = b.from === b.to && b.from > a.from && b.from < a.to || a.from === a.to && a.from > b.from && a.from < b.to;
      if (overlap || insertionInside || sameInsertion && prev.fieldId !== edit.fieldId) throw new Error("Các vùng biến chồng nhau; hãy duyệt lại kết quả quét.");
    }
    group.push(edit);
    groups.set(key, group);
  }
  const changedParts = new Set<string>();
  for(const drawing of removeDrawings)drawing.remove();
  for (const [key, group] of groups) {
    const { part, placement } = group[0].binding;
    const target = targets.get(key)!;
    let p = target;
    if (placement === "afterParagraph") {
      p = target.ownerDocument.createElementNS(W, "w:p");
      const properties = Array.from(target.children).find(e => isW(e, "pPr"));
      if (properties) {
        const copied = properties.cloneNode(true) as Element;
        // A new slot inherits layout, but must not introduce a section/page boundary or a list item.
        for (const child of Array.from(copied.children)) if (["sectPr", "numPr", "outlineLvl"].some(tag => isW(child, tag))) child.remove();
        p.appendChild(copied);
      }
      target.parentNode!.insertBefore(p, target.nextSibling);
    }
    const paragraphEdits = placement === "afterParagraph"
      ? group.map(e => ({ ...e, binding: { ...e.binding, from: 0, to: 0 } })) : group;
    // Boundaries and a column may share the same empty paragraph. Join insertions
    // deterministically before applying right-to-left replacements.
    const combined: Edit[] = [];
    for (const edit of paragraphEdits.sort((a, b) => rank(a.binding) - rank(b.binding))) {
      const existing = combined.find(e => e.binding.from === edit.binding.from && e.binding.to === edit.binding.to && edit.binding.from === edit.binding.to);
      if (existing) existing.value += edit.value;
      else combined.push({ ...edit });
    }
    for (const { binding: b, value } of combined.sort((a, b) => b.binding.from - a.binding.from || b.binding.to - a.binding.to)) {
      const content = paragraphText(p);
      if (!content.segments.length && b.from === 0 && b.to === 0) insertInEmptyParagraph(p, value);
      else {
        replaceRange(content.segments, b.from, b.to, value);
        // Sau khi chèn biến, nếu trong đoạn có thẻ <w:tab/> đi kèm mốc leader="dot",
        // hoặc các dải ký tự chấm thô '........' theo sau biến, tiến hành dọn sạch để không bị lem nhem
        const trailingTabs = descendants(p, "tab");
        for (const tab of trailingTabs) {
          tab.remove();
        }
      }
    }
    const slotEdit = group.find(e => e.binding.slot);
    if (slotEdit?.binding.slot) {
      const candidate = confirmedFields.find(c => c.id === slotEdit.fieldId || c.field.name === slotEdit.fieldId);
      const align = candidate?.field.signature?.align ?? "center";
      applySlotProperties(p, slotEdit.binding.slot, align);
    }
    changedParts.add(part);
  }
  for (const part of changedParts) working.zip.file(part, new XMLSerializer().serializeToString(working.docs.get(part)!));
  const compiled = scanLoadedDocx(working);
  if (compiled.warnings.some(w => ["INVALID_MARKER", "MARKER_TYPE_CONFLICT", "TABLE_BOUNDARY"].includes(w.code))) throw new Error("Marker sau biên dịch không hợp lệ.");
  const actual = compiled.candidates.filter(c => c.detector === "marker");
  if (actual.length !== names.size || actual.some(c => !names.has(c.field.name))) throw new Error("Danh sách marker sau biên dịch không khớp schema.");
  const output = await working.zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return new Blob([new Uint8Array(output).buffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
