import { useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import { parseMarkers } from "@/lib/docx-scan";

interface Props { file: Blob | null; selected?: string; onSelect?: (name: string) => void }
export function MarkerDocxPreview({ file, selected, onSelect }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let canceled = false;
    if (!ready || !file || !frame.current?.contentDocument) return;
    const doc = frame.current.contentDocument;
    const container = doc.createElement("div");
    doc.body.replaceChildren(container);
    const controls = doc.createElement("style");
    // Only marker decorations. Document typography/table widths come from docx-preview.
    controls.textContent = "mark[data-field]{background:#dbeafe;color:inherit;cursor:pointer;outline-offset:2px}mark[data-kind=signature]{background:#bbf7d0}mark[data-kind=check]{background:#fff0b3}mark[data-selected]{outline:2px solid #21409A}";
    doc.head.appendChild(controls);
    setBusy(true); setError("");
    void file.arrayBuffer().then(bytes => renderAsync(bytes, container, undefined, { ignoreWidth: false, ignoreHeight: false, ignoreFonts: false, breakPages: true, ignoreLastRenderedPageBreak: false, renderHeaders: true, renderFooters: true })).then(() => {
      if (canceled) return;
      const walker = doc.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      while (walker.nextNode()) if (walker.currentNode.textContent?.includes("{{")) nodes.push(walker.currentNode as Text);
      for (const node of nodes) {
        if (node.parentElement?.closest("style,script")) continue;
        const value = node.data;
        let markers;
        try { markers = parseMarkers(value); } catch { continue; }
        const fragment = doc.createDocumentFragment(); let offset = 0;
        for (const marker of markers) {
          fragment.append(value.slice(offset, marker.from));
          const mark = doc.createElement("mark"); mark.dataset.field = marker.name; mark.dataset.kind = marker.kind; mark.textContent = marker.raw; mark.tabIndex = 0;
          mark.setAttribute("role", "button"); mark.setAttribute("aria-label", `Biến ${marker.name}`);
          mark.onclick = () => onSelectRef.current?.(marker.name);
          mark.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectRef.current?.(marker.name); } };
          fragment.append(mark); offset = marker.to;
        }
        fragment.append(value.slice(offset)); node.replaceWith(fragment);
      }
    }).catch(e => { if (!canceled) setError(e instanceof Error ? e.message : "Không xem trước được Word."); }).finally(() => { if (!canceled) setBusy(false); });
    return () => { canceled = true; controls.remove(); };
  }, [file, ready]);
  useEffect(() => {
    const marks = frame.current?.contentDocument?.querySelectorAll<HTMLElement>("mark[data-field]");
    marks?.forEach(mark => {
      if (mark.dataset.field === selected) mark.dataset.selected = "true";
      else delete mark.dataset.selected;
    });
    Array.from(marks ?? []).find(mark => mark.dataset.field === selected)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [selected, busy]);
  return <section aria-label="Xem trước tài liệu" className="min-w-0 rounded border bg-white">
    {busy && <p role="status" className="p-3 text-sm">Đang dựng bản xem trước…</p>}
    {error && <p role="alert" className="p-3 text-red-700">{error}</p>}
    <iframe title="Bản xem trước Word" ref={frame} onLoad={() => setReady(true)} className="h-[75vh] w-full border-0" sandbox="allow-same-origin" srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src blob: data:; style-src 'unsafe-inline'; font-src blob: data:;"></head><body></body></html>`} />
  </section>;
}
