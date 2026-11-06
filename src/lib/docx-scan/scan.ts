import type { FieldSchema } from "../../services/formTemplate.types";
import type { DocxInput, FieldCandidate, LoadedDocx, Marker, ScanResult, SourceBinding } from "./types";
import { attr, child, descendants, elementPath, isW, loadDocx, paragraphText } from "./xml";
import { inferType } from "./infer";
import { parseMarkers, slug, uniqueName } from "./markers";

interface Paragraph { part: string; element: Element; text: string }
const signatureWords = /^(?:ky_(?:va_)?ghi_ro(?:_ho_ten)?|ky_ten|nguoi_lap(?:_bieu)?|nguoi_bao_cao|nguoi_de_nghi|nguoi_thuc_hien|tac_gia(?:_sang_kien)?|xac_nhan(?:_cua_.*)?|truong_don_vi|chu_tich(?:_hoi_dong)?|thu_ky)$/;
const isSignature = (s: string) => signatureWords.test(slug(s));

function binding(p: Paragraph, from: number, to: number, extra: Partial<SourceBinding> = {}): SourceBinding {
  return { part: p.part, paragraphPath: elementPath(p.element), from, to, expectedText: p.text.slice(from, to), ...extra };
}
function parentOfKind(el: Element, name: string): Element | undefined {
  let p = el.parentElement;
  while (p) { if (isW(p, name)) return p; p = p.parentElement; }
  return undefined;
}
function cellParagraphs(cell: Element, part: string): Paragraph[] {
  return descendants(cell, "p").filter(p => parentOfKind(p, "tc") === cell)
    .map(element => ({ part, element, text: paragraphText(element).text }));
}
function hasGraphics(el: Element): boolean { return descendants(el, "drawing").length > 0 || descendants(el, "pict").length > 0 || descendants(el, "tbl").length > 0; }

export function scanLoadedDocx(source: LoadedDocx): ScanResult {
  const result: ScanResult = { source, candidates: [], warnings: [] };
  const used = new Set<string>();
  const claims = new Map<Element, { from: number; to: number }[]>();
  const paragraphs: Paragraph[] = [];
  const markerFields = new Map<string, FieldCandidate>();
  const markClaims = (p: Paragraph, bindings: SourceBinding[]) => {
    const ranges = claims.get(p.element) ?? [];
    ranges.push(...bindings.filter(b => b.part === p.part && b.paragraphPath.join("/") === elementPath(p.element).join("/")).map(b => ({ from: b.from, to: b.to })));
    claims.set(p.element, ranges);
  };
  const available = (p: Paragraph, from = 0, to = p.text.length) => !(claims.get(p.element) ?? []).some(r =>
    from === to ? r.from <= from && r.to >= to : r.from < to && r.to > from);
  const add = (p: Paragraph, label: string, detector: FieldCandidate["detector"], confidence: number,
    bindings: SourceBinding[], override: Partial<FieldSchema> = {}) => {
    const field: FieldSchema = { name: uniqueName(slug(label), used), label, type: inferType(label), confidence, ...override };
    const candidate: FieldCandidate = { id: `candidate_${result.candidates.length + 1}`, field, detector,
      context: p.text.slice(0, 300), bindings, sourceHash: source.sourceHash, requiresConfirmation: confidence < 0.9 };
    result.candidates.push(candidate);
    for (const q of paragraphs) markClaims(q, bindings);
    return candidate;
  };

  for (const [part, doc] of source.docs) {
    for (const element of descendants(doc.documentElement, "p")) paragraphs.push({ part, element, text: paragraphText(element).text });
    if (descendants(doc.documentElement, "del").length || doc.getElementsByTagNameNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "del").length)
      result.warnings.push({ code: "TRACKED_CHANGES", message: "Bỏ qua văn bản đã xóa; cần duyệt thay đổi trong Word trước khi xuất bản template.", part });
  }

  // Explicit names are reserved before inferred names, including markers split across runs.
  const explicit: { p: Paragraph; marker: Marker }[] = [];
  for (const p of paragraphs) {
    try { for (const marker of parseMarkers(p.text)) { explicit.push({ p, marker }); used.add(marker.name); } }
    catch (error) {
      result.warnings.push({ code: "INVALID_MARKER", message: error instanceof Error ? error.message : String(error), part: p.part });
      claims.set(p.element, [{ from: 0, to: p.text.length }]);
    }
  }
  for (const { p, marker } of explicit) {
    let candidate = markerFields.get(marker.name);
    if (!candidate) {
      const isTable = marker.kind === "tableStart" || marker.kind === "tableEnd" || marker.column !== undefined;
      const type = isTable ? "table" : marker.kind === "signature" ? "signature" : marker.kind === "date" ? "date"
        : marker.kind === "check" ? marker.option ? "radio" : "checkbox" : inferType(marker.name);
      candidate = {
        id: `candidate_${result.candidates.length + 1}`, field: { name: marker.name, label: marker.name, type, confidence: 1,
          ...(isTable ? { columns: [] } : {}), ...(type === "radio" ? { options: [] } : {}) },
        detector: "marker", context: p.text.slice(0, 300), bindings: [], sourceHash: source.sourceHash, requiresConfirmation: false,
      };
      markerFields.set(marker.name, candidate);
      result.candidates.push(candidate);
    }
    if (marker.column && !candidate.field.columns?.some(c => c.name === marker.column)) {
      if (candidate.field.type !== "table") {
        result.warnings.push({ code: "MARKER_TYPE_CONFLICT", message: `Biến ${marker.name} vừa là biến thường vừa là bảng.`, part: p.part });
      } else candidate.field.columns!.push({ name: marker.column, label: marker.column, type: inferType(marker.column), confidence: 1 });
    }
    if (marker.kind === "signature" && candidate.field.type !== "signature"
      || candidate.field.type === "signature" && marker.kind !== "signature"
      || ["tableStart", "tableEnd"].includes(marker.kind) && candidate.field.type !== "table") {
      result.warnings.push({ code: "MARKER_TYPE_CONFLICT", message: `Biến ${marker.name} có marker khác kiểu.`, part: p.part });
    }
    if (marker.option && !candidate.field.options?.includes(marker.option)) candidate.field.options?.push(marker.option);
    if (candidate.field.options) candidate.field.optionKeys = [...candidate.field.options];
    const b = binding(p, marker.from, marker.to, { markerKind: marker.kind, column: marker.column, option: marker.option, datePart: marker.datePart });
    candidate.bindings.push(b);
    markClaims(p, [b]);
  }

  // Structured controls have priority over heuristics. A multi-paragraph control remains
  // a reviewed candidate; its placeholder content is cleared only inside its own paragraphs.
  for (const [part, doc] of source.docs) {
    for (const control of descendants(doc.documentElement, "sdt")) {
      const props = child(control, "sdtPr");
      const label = props ? attr(child(props, "tag"), "val") || attr(child(props, "alias"), "val") : "";
      const content = child(control, "sdtContent");
      if (!label || !content) continue;
      const controlPs = paragraphs.filter(p => p.part === part && (content.contains(p.element) || p.element.contains(content)));
      const ranges = controlPs.map(p => {
        // A run-level SDT owns only some text nodes of its enclosing paragraph.
        const segments = paragraphText(p.element).segments.filter(s => content.contains(s.element));
        if (!segments.length) return null;
        return { p, from: segments[0].start, to: segments.at(-1)!.end };
      }).filter((r): r is { p: Paragraph; from: number; to: number } => r !== null);
      if (!ranges.length || ranges.some(r => !available(r.p, r.from, r.to))) continue;
      const checkbox = props && (descendants(props, "checkBox").length > 0 || Array.from(props.children).some(e => e.localName === "checkbox"));
      const choices = props && (child(props, "dropDownList") || child(props, "comboBox"));
      const options = choices ? Array.from(choices.children).filter(e => isW(e, "listItem")).map(e => attr(e, "value") || attr(e, "displayText")) : undefined;
      const bindings = ranges.map(r => binding(r.p, r.from, r.to, { markerKind: checkbox ? "check" : "value" }));
      // Avoid duplicating one logical value over all paragraphs until a reviewer chooses its range.
      if (bindings.length > 1) {
        result.warnings.push({ code: "MULTI_PARAGRAPH_CONTROL", message: `Content control '${label}' có nhiều đoạn; cần xác nhận vùng thay thế.`, part });
        continue;
      }
      add(ranges[0].p, label, "contentControl", 0.98, bindings,
        checkbox ? { type: "checkbox" } : choices ? { type: "select", options } : props && child(props, "date") ? { type: "date" } : {});
    }
  }

  for (const p of paragraphs) {
    // FORMTEXT fields can be split over runs. Only the displayed result is replaced.
    const all = Array.from(p.element.getElementsByTagNameNS("*", "*"));
    let fieldStart = -1;
    let fieldName = "";
    let instruction = "";
    let inResult = false;
    let from = -1;
    let to = -1;
    const segs = paragraphText(p.element).segments;
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (isW(el, "fldChar") && attr(el, "fldCharType") === "begin") { fieldStart = i; instruction = ""; inResult = false; from = -1; to = -1; fieldName = ""; }
      if (fieldStart >= 0 && isW(el, "name")) fieldName = attr(el, "val");
      if (fieldStart >= 0 && isW(el, "instrText")) instruction += el.textContent ?? "";
      if (fieldStart >= 0 && isW(el, "fldChar") && attr(el, "fldCharType") === "separate") inResult = true;
      const seg = segs.find(s => s.element === el);
      if (inResult && seg) { if (from < 0) from = seg.start; to = seg.end; }
      if (fieldStart >= 0 && isW(el, "fldChar") && attr(el, "fldCharType") === "end") {
        if (/\bFORMTEXT\b/.test(instruction) && from >= 0 && available(p, from, to)) add(p, fieldName || "Trường nhập", "legacyForm", 0.95, [binding(p, from, to)]);
        fieldStart = -1;
      }
    }

    const leader = "(?:[.\\u2026_]+|[ \\u00a0]{2,})";
    const datePattern = new RegExp(`ngày[ \\u00a0]*(${leader})[ \\u00a0]*tháng[ \\u00a0]*(${leader})[ \\u00a0]*năm[ \\u00a0]*(${leader}|\\d{4})`, "giu");
    for (const m of p.text.matchAll(datePattern)) {
      if (!available(p, m.index!, m.index! + m[0].length)) continue;
      let offset = m.index!;
      const bindings: SourceBinding[] = [];
      for (const [i, part] of (["day", "month", "year"] as const).entries()) {
        const start = p.text.indexOf(m[i + 1], offset);
        bindings.push(binding(p, start, start + m[i + 1].length, { markerKind: "date", datePart: part }));
        offset = start + m[i + 1].length;
      }
      const fixedYear = /^\d{4}$/.test(m[3]);
      add(p, "Ngày tháng năm", "date", fixedYear ? 0.8 : 0.92, bindings, { type: "date", format: "dd/MM/yyyy" });
      if (fixedYear) result.warnings.push({ code: "FIXED_DATE_YEAR", message: `Năm ${m[3]} sẽ trở thành một phần của biến ngày; cần xác nhận.`, part: p.part });
    }
    for (const m of p.text.matchAll(/([^:\n]+):\s*([.\u2026_]{3,}(?:[ \t\n]*[.\u2026_]{3,})*)/gu)) {
      const to = m.index! + m[0].length;
      const from = to - m[2].length;
      if (!available(p, from, to)) continue;
      const label = m[1].trim();
      add(p, label, "leader", 0.85, [binding(p, from, to, { markerKind: inferType(label) === "signature" ? "signature" : "value" })], m[2].includes("\n") ? { type: "textarea" } : {});
    }
    const boxes = Array.from(p.text.matchAll(/[☐☑☒]/gu)).filter(m => available(p, m.index!, m.index! + 1));
    if (boxes.length) {
      const label = p.text.slice(0, boxes[0].index!).replace(/[:\s]+$/, "").trim() || "Lựa chọn";
      const optionIds = new Set<string>();
      const options = boxes.map((m, i) => p.text.slice(m.index! + 1, boxes[i + 1]?.index ?? p.text.length).trim().replace(/[;,]+$/, ""));
      const bindings = boxes.map((m, i) => binding(p, m.index!, m.index! + 1, { markerKind: "check", option: boxes.length > 1 ? uniqueName(slug(options[i]), optionIds) : undefined }));
      add(p, label, "checkbox", boxes.length > 1 ? 0.7 : 0.9, bindings,
        { type: boxes.length > 1 ? "radio" : "checkbox", ...(boxes.length > 1 ? { options, optionKeys: bindings.map(b => b.option!) } : {}) });
    }
  }

  for (const [part, doc] of source.docs) {
    for (const table of descendants(doc.documentElement, "tbl")) {
      const rows = Array.from(table.children).filter(e => isW(e, "tr"));
      const rowCells = rows.map(row => Array.from(row.children).filter(e => isW(e, "tc")));
      const texts = rowCells.map(cells => cells.map(cell => cellParagraphs(cell, part).map(p => p.text).join("\n").trim()));
      const header = texts[0];
      const prototype = rowCells[1];
      const listTable = header && header.length >= 2 && header.every(Boolean) && !header.some(isSignature)
        && prototype?.length === header.length && texts.slice(1).every(row => row.length === header.length && row.every(t => !t))
        && rowCells.slice(1).flat().every(cell => !hasGraphics(cell));
      if (listTable) {
        const merged = rowCells.flat().some(cell => descendants(cell, "gridSpan").length || descendants(cell, "vMerge").length);
        if (merged) {
          result.warnings.push({ code: "MERGED_TABLE", message: "Bảng danh sách có ô gộp; cần xác định hàng mẫu thủ công.", part });
          continue;
        }
        const ps = prototype.map(cell => cellParagraphs(cell, part)[0]);
        if (ps.some(p => !p || !available(p))) continue;
        const columnNames = new Set<string>();
        const columns = header.map(label => ({ name: uniqueName(slug(label), columnNames), label, type: inferType(label), confidence: 0.8 }));
        const bindings = ps.map((p, i) => binding(p, 0, p.text.length, { column: columns[i].name }));
        bindings.push(binding(ps[0], 0, 0, { markerKind: "tableStart" }), binding(ps.at(-1)!, ps.at(-1)!.text.length, ps.at(-1)!.text.length, { markerKind: "tableEnd" }));
        add(ps[0], "Danh sách", "table", 0.8, bindings, { type: "table", columns });
        if (rows.length > 2) result.warnings.push({ code: "EXTRA_EMPTY_ROWS", message: "Bảng có nhiều hàng trống; chỉ hàng đầu là hàng mẫu. Các hàng khác được giữ nguyên.", part });
        continue;
      }
      for (const cells of rowCells) {
        if (cells.length !== 2) continue;
        const label = cellParagraphs(cells[0], part).map(p => p.text).join(" ").trim();
        const targets = cellParagraphs(cells[1], part);
        if (!label || label.length > 100 || isSignature(label) || hasGraphics(cells[1]) || targets.some(p => p.text.trim()) || !targets[0] || !available(targets[0])) continue;
        add(targets[0], label.replace(/[:\s]+$/, ""), "labelCell", 0.75, [binding(targets[0], 0, 0)]);
      }
    }
  }

  for (const p of paragraphs) {
    if (!isSignature(p.text) || !available(p) || p.text.length > 180) continue;
    const cell = parentOfKind(p.element, "tc");
    const peers = cell ? cellParagraphs(cell, p.part) : paragraphs.filter(q => q.part === p.part && q.element.parentElement === p.element.parentElement);
    const index = peers.findIndex(q => q.element === p.element);
    const isInstruction = (text: string) => /^ky_(?:va_)?ghi_ro|^ky_ten$/.test(slug(text));
    if (/[:：]/.test(p.text) && !peers.slice(index + 1, index + 4).some(q => isInstruction(q.text))) continue;
    const block = [p];
    let pendingSpacers: Paragraph[] = [];
    for (const q of peers.slice(index + 1, index + 8)) {
      const key = slug(q.text);
      if (!available(q)) break;
      if (!q.text.trim()) {
        if (hasGraphics(q.element)) break;
        pendingSpacers.push(q);
        continue;
      }
      if (isInstruction(q.text) || /^\s*\(/.test(q.text) && /(?:dong_tac_gia|truong_nhom)/.test(key)) {
        block.push(...pendingSpacers, q);
        pendingSpacers = [];
      }
      else break;
    }
    const anchor = block.at(-1)!;
    const next = peers[peers.findIndex(q => q.element === anchor.element) + 1];
    if (next && !available(next)) continue;
    // Do not place a slot into an existing drawing, or erase the signer caption.
    const existingSlot = block.find(q => q !== p && !q.text.trim() && !hasGraphics(q.element) && available(q));
    const target = existingSlot ?? (next && !next.text.trim() && !hasGraphics(next.element) && available(next) ? next : anchor);
    const offset = target === anchor ? anchor.text.length : 0;
    const candidate = add(target, p.text.trim(), "signature", 0.65, [binding(target, offset, offset, { markerKind: "signature", ...(target === anchor ? { placement: "afterParagraph" as const } : {}) })], { type: "signature", signature: { widthPt: 120, align: "center" } });
    candidate.context = block.map(q => q.text).join("\n");
    for (const q of block) claims.set(q.element, [{ from: 0, to: q.text.length }]);
  }
  // Explicit table markers must be paired within a single row; compilation validates the full contract.
  for (const candidate of result.candidates.filter(c => c.field.type === "table" && c.detector === "marker")) {
    const starts = candidate.bindings.filter(b => b.markerKind === "tableStart");
    const ends = candidate.bindings.filter(b => b.markerKind === "tableEnd");
    if (starts.length !== 1 || ends.length !== 1) result.warnings.push({ code: "TABLE_BOUNDARY", message: `Bảng ${candidate.field.name} cần đúng một marker mở và đóng.`, part: candidate.bindings[0]?.part });
  }
  // Word symbols encoded only via w:sym are not Unicode checkbox text.
  for (const [part, doc] of source.docs) if (descendants(doc.documentElement, "sym").length)
    result.warnings.push({ code: "SYMBOL_FONT", message: "Có ký hiệu từ font biểu tượng; cần duyệt thủ công các checkbox dạng w:sym.", part });
  return result;
}

export async function scanDocx(input: DocxInput): Promise<ScanResult> { return scanLoadedDocx(await loadDocx(input)); }
