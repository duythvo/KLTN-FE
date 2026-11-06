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
export function child(el: Element, name: string): Element | undefined { return Array.from(el.children).find(e => isW(e, name)); }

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

/** Offsets use UTF-16, like RegExp.index and DOM text offsets. Never merge runs. */
export function replaceRange(segments: TextSegment[], from: number, to: number, value: string): void {
  const length = segments.at(-1)?.end ?? 0;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from || to > length) throw new Error("Khoảng thay thế OpenXML không hợp lệ.");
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
    seg.element.textContent = seg.text.slice(0, from - seg.start) + value + seg.text.slice(from - seg.start);
    seg.element.setAttributeNS(XML, "xml:space", "preserve");
    return;
  }
  const affected = segments.filter(s => s.end > from && s.start < to);
  const first = affected[0];
  if (!first) throw new Error("Không tìm thấy đoạn cần thay thế.");
  let target = first.element;
  if (first.kind !== "text") {
    target = first.element.ownerDocument.createElementNS(W, "w:t");
    first.element.parentNode?.insertBefore(target, first.element);
  }
  for (const seg of affected) {
    const prefix = seg.text.slice(0, Math.max(0, from - seg.start));
    const suffix = seg.text.slice(Math.min(seg.text.length, to - seg.start));
    if (seg === first) target.textContent = prefix + value + (seg.kind === "text" ? suffix : "");
    else if (seg.kind === "text") seg.element.textContent = prefix + suffix;
    if (seg.kind === "text") seg.element.setAttributeNS(XML, "xml:space", "preserve");
    else seg.element.remove();
  }
  target.setAttributeNS(XML, "xml:space", "preserve");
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
