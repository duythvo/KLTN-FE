import JSZip from "jszip";
import type { DocxInput, LoadedDocx, ParagraphText, TextSegment } from "./types";

export const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
export const MC = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const XML = "http://www.w3.org/XML/1998/namespace";
const textNamespaces = new Set([W,
  "http://schemas.microsoft.com/office/word/2010/wordml",
  "http://schemas.microsoft.com/office/word/2010/wordprocessingShape",
  "http://schemas.openxmlformats.org/drawingml/2006/main",
  "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
]);

export function isW(el: Element, name: string): boolean { return el.namespaceURI === W && el.localName === name; }
export function attr(el: Element | null | undefined, name: string): string { return el?.getAttributeNS(W, name) ?? ""; }
export function child(el: Element | null | undefined, name: string): Element | undefined { if (!el) return undefined; return Array.from(el.children).find(e => isW(e, name)); }

function alternateBranch(el: Element): Element | undefined {
  return Array.from(el.children).find(e => e.namespaceURI === MC && e.localName === "Choice"
    && (e.getAttribute("Requires") ?? "").split(/\s+/).filter(Boolean).every(prefix => textNamespaces.has(e.lookupNamespaceURI(prefix) ?? "")))
    ?? Array.from(el.children).find(e => e.namespaceURI === MC && e.localName === "Fallback");
}

/** One supported AlternateContent branch, no deleted text, no duplicate fallback text. */
export function descendants(root: Element, name: string): Element[] {
  const result: Element[] = [];
  const visit = (el: Element) => {
    if (isW(el, "del") || isW(el, "moveFrom")) return;
    if (el.namespaceURI === MC && el.localName === "AlternateContent") {
      const branch = alternateBranch(el);
      if (branch) visit(branch);
      return;
    }
    if (isW(el, name)) result.push(el);
    for (const c of Array.from(el.children)) visit(c);
  };
  visit(root);
  return result;
}

export function paragraphText(paragraph: Element): ParagraphText {
  let text = "";
  const segments: TextSegment[] = [];
  const visit = (el: Element) => {
    if (el !== paragraph && isW(el, "p")) return; // Textbox paragraphs are scanned separately.
    // w:pPr/w:tabs/w:tab defines tab stops; it is not displayed text.
    if (isW(el, "pPr") || isW(el, "rPr") || isW(el, "sectPr")) return;
    if (isW(el, "del") || isW(el, "moveFrom")) return;
    if (el.namespaceURI === MC && el.localName === "AlternateContent") {
      const branch = alternateBranch(el);
      if (branch) visit(branch);
      return;
    }
    const kind = isW(el, "t") ? "text" : isW(el, "tab") ? "tab" : isW(el, "br") || isW(el, "cr") ? "break" : null;
    if (kind) {
      const value = kind === "text" ? el.textContent ?? "" : kind === "tab" ? "\t" : "\n";
      segments.push({ element: el, kind, text: value, start: text.length, end: text.length + value.length });
      text += value;
      return;
    }
    for (const c of Array.from(el.children)) visit(c);
  };
  visit(paragraph);
  return { text, segments };
}

export function elementPath(el: Element): number[] {
  const path: number[] = [];
  let current = el;
  while (current.parentElement) {
    path.unshift(Array.from(current.parentElement.children).indexOf(current));
    current = current.parentElement;
  }
  return path;
}
export function atPath(doc: XMLDocument, path: number[]): Element {
  let el: Element = doc.documentElement;
  for (const index of path) {
    const next = el.children[index];
    if (!next) throw new Error("Vị trí OpenXML không còn khớp với file gốc.");
    el = next;
  }
  return el;
}

/** Offsets use UTF-16, like RegExp.index and DOM text offsets.
 * Preserves typography <w:rPr> by cleanly splitting runs into independent token runs.
 */
export function replaceRange(segments: TextSegment[], from: number, to: number, value: string): void {
  const length = segments.at(-1)?.end ?? 0;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from || to > length) throw new Error("Khoảng thay thế OpenXML không hợp lệ.");

  const doc = segments[0]?.element.ownerDocument;
  if (!doc) throw new Error("Không có node văn bản tại vị trí chèn.");

  const getParentRun = (el: Element): Element | null => {
    let p: Element | null = el.parentElement;
    while (p && !isW(p, "r")) p = p.parentElement;
    return p;
  };

  const createFormattedRun = (sourceRun: Element | null, textVal: string): Element => {
    const newRun = doc.createElementNS(W, "w:r");
    if (sourceRun && isW(sourceRun, "r")) {
      const rPr = child(sourceRun, "rPr");
      if (rPr) newRun.appendChild(rPr.cloneNode(true));
    }
    const t = doc.createElementNS(W, "w:t");
    t.textContent = textVal;
    t.setAttributeNS(XML, "xml:space", "preserve");
    newRun.appendChild(t);
    return newRun;
  };

  if (from === to) {
    const seg = segments.find(s => s.kind === "text" && s.start <= from && s.end >= from);
    if (!seg) {
      const boundary = segments.find(s => s.start === from || s.end === from);
      if (!boundary) throw new Error("Không có node văn bản tại vị trí chèn.");
      const text = boundary.element.ownerDocument.createElementNS(W, "w:t");
      text.textContent = value;
      text.setAttributeNS(XML, "xml:space", "preserve");
      boundary.element.parentNode!.insertBefore(text, boundary.start === from ? boundary.element : boundary.element.nextSibling);
      return;
    }

    const parentRun = getParentRun(seg.element);
    const prefix = seg.text.slice(0, from - seg.start);
    const suffix = seg.text.slice(from - seg.start);

    if (parentRun && parentRun.parentNode) {
      seg.element.textContent = prefix;
      seg.element.setAttributeNS(XML, "xml:space", "preserve");
      const tokenRun = createFormattedRun(parentRun, value);
      const suffixRun = createFormattedRun(parentRun, suffix);
      parentRun.parentNode.insertBefore(suffixRun, parentRun.nextSibling);
      parentRun.parentNode.insertBefore(tokenRun, suffixRun);
    } else {
      seg.element.textContent = prefix + value + suffix;
      seg.element.setAttributeNS(XML, "xml:space", "preserve");
    }
    return;
  }

  const affected = segments.filter(s => s.end > from && s.start < to);
  const first = affected[0];
  if (!first) throw new Error("Không tìm thấy đoạn cần thay thế.");

  const parentRun = getParentRun(first.element);
  const prefix = first.text.slice(0, Math.max(0, from - first.start));
  const last = affected[affected.length - 1];
  const suffix = last.kind === "text" ? last.text.slice(Math.min(last.text.length, to - last.start)) : "";

  first.element.textContent = prefix;
  first.element.setAttributeNS(XML, "xml:space", "preserve");

  if (parentRun && parentRun.parentNode) {
    const tokenRun = createFormattedRun(parentRun, value);
    let nextAnchor: Node | null = parentRun.nextSibling;
    if (suffix.length > 0) {
      const suffixRun = createFormattedRun(getParentRun(last.element) ?? parentRun, suffix);
      parentRun.parentNode.insertBefore(suffixRun, nextAnchor);
      nextAnchor = suffixRun;
    }
    parentRun.parentNode.insertBefore(tokenRun, nextAnchor);
  } else {
    first.element.textContent = prefix + value + suffix;
  }

  for (let i = 1; i < affected.length; i++) {
    const seg = affected[i];
    seg.element.remove();
  }
}

export function insertInEmptyParagraph(p: Element, value: string): void {
  if (paragraphText(p).text.length) throw new Error("Đoạn văn đích không còn trống.");
  const run = p.ownerDocument.createElementNS(W, "w:r");
  const text = p.ownerDocument.createElementNS(W, "w:t");
  text.setAttributeNS(XML, "xml:space", "preserve");
  text.textContent = value;
  run.appendChild(text);
  p.appendChild(run);
}

export function isTableParagraph(p: Element): boolean {
  for (let parent = p.parentElement; parent; parent = parent.parentElement) {
    if (parent.namespaceURI === W && parent.localName === "tc") return true;
  }
  return false;
}

export function detectSignatureAlignment(anchor: Element): "left" | "center" | "right" {
  if (isTableParagraph(anchor)) return "center";
  const pPr = child(anchor, "pPr");
  const jc = attr(child(pPr, "jc"), "val");
  if (jc === "right") return "right";

  const ind = child(pPr, "ind");
  const left = Number(attr(ind, "left") || attr(ind, "w:left") || 0);
  const firstLine = Number(attr(ind, "firstLine") || attr(ind, "w:firstLine") || 0);
  if (left >= 2880 || firstLine >= 2880) return "right";

  const text = paragraphText(anchor).text;
  const leading = text.match(/^[\s\u00A0\t]+/)?.[0] || "";
  if (leading.length >= 15 || leading.includes("\t")) return "right";

  let prev = anchor.previousElementSibling;
  for (let i = 0; i < 3 && prev; i++) {
    if (isW(prev, "p")) {
      const prevText = paragraphText(prev).text;
      const prevLeading = prevText.match(/^[\s\u00A0\t]+/)?.[0] || "";
      const prevJc = attr(child(child(prev, "pPr"), "jc"), "val");
      const prevInd = child(child(prev, "pPr"), "ind");
      const prevLeft = Number(attr(prevInd, "left") || attr(prevInd, "w:left") || 0);
      if (prevJc === "right" || prevLeft >= 2880 || prevLeading.length >= 15 || prevLeading.includes("\t")) {
        return "right";
      }
    }
    prev = prev.previousElementSibling;
  }

  if (jc === "center") return "center";
  return "center";
}

export async function loadDocx(input: DocxInput): Promise<LoadedDocx> {
  const bytes = input instanceof Blob ? new Uint8Array(await input.arrayBuffer()) : input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength > 32 * 1024 * 1024) throw new Error("File DOCX vượt quá 32 MB.");
  const hashBuffer = new Uint8Array(bytes).buffer;
  const sourceHash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", hashBuffer)), b => b.toString(16).padStart(2, "0")).join("");
  const zip = await JSZip.loadAsync(bytes);
  if (!zip.file("[Content_Types].xml") || !zip.file("word/document.xml")) throw new Error("File không phải DOCX hợp lệ.");
  const parts = Object.keys(zip.files).filter(name => /^word\/(?:document|header\d*|footer\d*)\.xml$/.test(name)).sort();
  const docs = new Map<string, XMLDocument>();
  let xmlSize = 0;
  for (const part of parts) {
    const xml = await zip.file(part)!.async("string");
    xmlSize += xml.length;
    if (xmlSize > 24 * 1024 * 1024) throw new Error("Nội dung XML của DOCX quá lớn.");
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("DOCX chứa khai báo XML không được hỗ trợ.");
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length || !doc.documentElement) throw new Error(`XML lỗi trong ${part}.`);
    if (doc.documentElement.namespaceURI !== W) throw new Error(`Không hỗ trợ namespace OpenXML trong ${part}.`);
    docs.set(part, doc);
  }
  return { zip, docs, sourceHash };
}
