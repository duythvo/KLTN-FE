import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SuperDocEditor } from "@superdoc-dev/react";
import "@superdoc-dev/react/style.css";
import type { SuperDoc } from "superdoc";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, ImageIcon, ListChecks, MousePointerClick, PenLine, SquareCheck, Table2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/axios";
import type { FieldSchema, V3TextWrap } from "@/services/formTemplate.types";
import { FIELD_NAME, uniqueName, variableKey } from "@/lib/docx-scan/markers";
import { parseTag, type DocxEditorAdapter, type InsertMode, type PlacedImage, type PlacedVariable } from "./adapter";
import { SuperDocAdapter } from "./superDocAdapter";
import { v3TemplateApi, type V3TableAnalysis } from "./api";
import { badgeCss, cleanLabel, isChoiceType, isPictureType, reconcile, suggestField, tableField } from "./fields";
import { ChoiceSweepCard, DateScanCard, FieldEditor, FieldList, PanelFrame, TablePanel, type DateCandidate, type TableEdits } from "./VariablePanel";
import { findDatePatterns, patternAt, suggestedDateName, type DateMatch } from "./datePatterns";
import type { ParagraphText } from "./adapter";
import { textPointAt } from "./hitTest";
import { SUPERDOC_UI_VI, translateSuperdocUi } from "./superdocVi";
import { useVariableDrag, type DragSource, type DropEvent } from "./useVariableDrag";
import { suggestSource, typeForSource, type SmartType } from "./sources";

export interface TemplateDocxEditorProps {
  /**
   * null: SuperDoc starts on an empty document (the "Tạo biểu mẫu" dialog is shown over it); the Word file given
   * later is swapped into the running editor (~1 s) instead of starting a new one (~5 s).
   */
  file: File | null;
  initialFields?: FieldSchema[];
  saving?: boolean;
  onSave: (fields: FieldSchema[], compiled: Blob) => Promise<void>;
  onDirty?: () => void;
  /** set by the editor: reads the current document and variables (for the draft kept in the browser) */
  snapshotRef?: React.RefObject<EditorSnapshot | null>;
}

/** The document being edited and its variables; null while no Word file is shown yet. */
export type EditorSnapshot = () => Promise<{ fields: FieldSchema[]; docx: Blob } | null>;

/**
 * What Ctrl + sweeping (selecting text with the mouse while holding Ctrl / ⌘) does: create a variable or add a ☐ option.
 * A plain selection is left to text editing (bold, retype, delete…).
 */
type SweepMode = "variable" | "choice";
/** SuperDoc options: a fixed reference (a new object would rebuild the editor) — the toolbar fits the editor width. */
const SUPERDOC_MODULES = { toolbar: { responsiveToContainer: true } };
/** Formatting toolbar pinned above the pages instead of scrolling away with them. */
/**
 * Page and formatting toolbar as one sheet in the middle of the grey area (like Word / superdoc.dev): the pages are
 * centred, the toolbar is exactly as wide as the page (--kltn-page-w, measured), sits on its top edge and stays
 * there while scrolling. Collapsing the right-hand column widens the area: everything re-centres by itself.
 */
const EDITOR_CSS = `
.kltn-v3-editor .superdoc{justify-content:center}
.kltn-v3-editor .superdoc-toolbar-container{position:sticky;top:0;z-index:30;box-sizing:border-box;width:var(--kltn-page-w,816px);max-width:calc(100% - 24px);margin:16px auto 0;background:#fff;border:1px solid #e2e8f0;border-bottom-color:#edf1f6;border-radius:12px 12px 0 0;box-shadow:0 -1px 0 #fff,0 4px 10px -6px rgba(15,23,42,.18)}
.kltn-v3-editor .superdoc-toolbar-container .button-group{justify-content:center}
.kltn-v3-editor .superdoc-page{box-shadow:0 1px 3px rgba(15,23,42,.12)}
`;

/**
 * Box of an element once the layout has repainted it: first it must leave `from` (the box before the change — the
 * layout runs in a worker, a few frames later), then stay put for three frames. Null when the element is gone.
 */
async function settledBox(find: () => HTMLElement | null, from: DOMRect | null, timeoutMs = 2000): Promise<DOMRect | null> {
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const same = (a: DOMRect, b: DOMRect) => Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5;
  const until = performance.now() + timeoutMs;
  while (from && performance.now() < until) {
    await frame();
    const box = find()?.getBoundingClientRect();
    if (!box || !same(box, from)) break;
  }
  let last: DOMRect | null = null, stable = 0;
  while (performance.now() < until) {
    await frame();
    const box = find()?.getBoundingClientRect() ?? null;
    if (box && last && same(box, last)) {
      if (++stable >= 3) return box;
    } else stable = 0;
    last = box;
  }
  return last;
}
/** Swept text made only of a leader ("........") is replaced by the variable; a label keeps its text. */
const LEADER_ONLY = /^[\s.…_]+$/;
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const isNetworkError = (e: unknown) => {
  const err = e as { code?: string; message?: string; response?: unknown } | null;
  return !!err && !err.response && (err.code === "ERR_NETWORK" || err.message === "Network Error");
};
const serverDown = () => `Không kết nối được máy chủ KLTN-BE (${apiClient.defaults.baseURL ?? "backend"}). Hãy bật backend rồi thử lại.`;

/** Message shown for a failed action: the server's own message, or a plain explanation when it cannot be reached. */
function describeError(e: unknown): string {
  if (isNetworkError(e)) return serverDown();
  const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return message || (e instanceof Error ? e.message : String(e));
}
const PX_PER_PT = 96 / 72;

export function TemplateDocxEditor({ file, initialFields, saving, onSave, onDirty, snapshotRef }: TemplateDocxEditorProps) {
  const [docFile, setDocFile] = useState<File | null>(file);
  const [docKey, setDocKey] = useState(0);
  /** the Word file shown in the editor (null: still the empty start-up document) */
  const shown = useRef<File | null>(file);
  /** a file is being swapped into the running editor */
  const [opening, setOpening] = useState(false);
  const adapter = useRef<DocxEditorAdapter | null>(null);
  const [ready, setReady] = useState(false);
  const [placed, setPlaced] = useState<PlacedVariable[]>([]);
  const [images, setImages] = useState<PlacedImage[]>([]);
  const [fields, setFields] = useState<FieldSchema[]>(initialFields ?? []);
  const [selected, setSelected] = useState<string | null>(null);
  const [sweepMode, setSweepMode] = useState<SweepMode>("variable");
  /** option group the next swept ☐ goes into ("" = start a new group) */
  const [choiceGroup, setChoiceGroup] = useState("");
  /** "Ngày tháng" scan: blanks found in the document, waiting for the user to pick */
  const [dates, setDates] = useState<{ candidates: DateCandidate[]; found: Map<string, { paragraph: ParagraphText; match: DateMatch }> } | null>(null);
  const [tables, setTables] = useState<V3TableAnalysis[] | null>(null);
  const [tableEdits, setTableEdits] = useState<TableEdits>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<string[] | null>(null);
  /** last layout chosen per floating text variable (the text box itself lives in the DOCX) */
  const [textWraps, setTextWraps] = useState<Record<string, V3TextWrap>>({});
  const [collapsed, setCollapsed] = useState(false);
  const refreshTimer = useRef<number | undefined>(undefined);
  const lastSnapshot = useRef("");
  /** Bumped by every refresh and every editor change: a refresh overtaken by a newer one (or by a change) is dropped. */
  const refreshSeq = useRef(0);
  const docArea = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const a = adapter.current;
    if (!a) return;
    const seq = ++refreshSeq.current;
    try {
      const [vars, imgs] = await Promise.all([a.listVariables(), a.listImages()]);
      if (seq !== refreshSeq.current) return; // stale: the document changed while it was being read
      // typing refreshes after every pause: re-render the panel and badge styles only when the variables changed
      const snapshot = JSON.stringify([vars, imgs]);
      if (snapshot === lastSnapshot.current) return;
      lastSnapshot.current = snapshot;
      setPlaced(vars);
      setImages(imgs);
      setFields((prev) => reconcile(prev, vars).fields);
    } catch (e) {
      console.warn("refresh variables", e);
    }
  }, []);

  const scheduleRefresh = useCallback(() => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => void refresh(), 350);
  }, [refresh]);

  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);
  // the formatting toolbar takes the width of the page (zoom included)
  useEffect(() => {
    const area = docArea.current;
    if (!ready || !area) return;
    let last = 0;
    const measure = () => {
      const width = Math.round(area.querySelector<HTMLElement>(".superdoc-page")?.getBoundingClientRect().width ?? 0);
      if (width && width !== last) { last = width; area.style.setProperty("--kltn-page-w", `${width}px`); }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    const layout = area.querySelector(".superdoc-layout");
    if (layout) observer.observe(layout);
    const timer = window.setInterval(measure, 1000); // zoom changes repaint the pages (new elements)
    return () => { observer.disconnect(); window.clearInterval(timer); };
  }, [ready, docKey]);

  // SuperDoc's toolbar, dropdowns and right-click menu in Vietnamese
  useEffect(() => (ready && docArea.current ? translateSuperdocUi(docArea.current) : undefined), [ready]);

  const unplaced = useMemo(() => reconcile(fields, placed).unplaced, [fields, placed]);
  const names = useMemo(() => new Set(fields.map((f) => f.name)), [fields]);
  const selectedField = fields.find((f) => f.name === selected) ?? null;
  const css = useMemo(() => badgeCss(fields, selected), [fields, selected]);

  /** Runs an editor change with a status label. `refresh: false` = the variable list updates in the background. */
  const run = async (label: string, action: () => Promise<void>, success?: string, opts: { refresh?: boolean } = {}) => {
    if (!adapter.current) return;
    setBusy(label);
    // a background refresh must not land in the middle of this change (it would bring back what the change removes)
    window.clearTimeout(refreshTimer.current);
    refreshSeq.current++;
    try {
      await action();
      onDirty?.();
      if (success) toast.success(success);
      if (opts.refresh === false) scheduleRefresh();
      else await refresh();
    } catch (e) {
      console.warn(label, e);
      toast.error(describeError(e));
    } finally {
      setBusy(null);
    }
  };

  /** Insert or replace by name: the auto-refresh may already have registered the control as a plain text field. */
  const upsertField = (f: FieldSchema) => setFields((prev) => [...prev.filter((x) => x.name !== f.name), f]);

  const updateField = (name: string, patch: Partial<FieldSchema>) => {
    setFields((prev) => prev.map((f) => (f.name === name ? { ...f, ...patch } : f)));
    onDirty?.();
  };

  // ---------------------------------------------------------------- sweep → variable

  /** Variable key of a painted content control: kltn:key, kltn:key:option, kltn:table.col, kltn:table:tableKey. */
  const keyOfTag = (tag: string) => {
    const rest = tag.slice(5);
    return rest.startsWith("table:") ? rest.slice(6) : rest.split(":")[0].split(".")[0];
  };

  const selectField = (name: string, reveal = true) => {
    setSelected(name);
    setCollapsed(false);
    if (!reveal) return;
    const f = fields.find((x) => x.name === name);
    const first = placed.find((p) => (f?.type === "table" ? p.tableKey === name : p.key === name));
    if (first) adapter.current?.revealVariable(first.id);
  };

  /** Latest actions for callbacks that outlive a render (the "Hoàn tác" button of a toast). */
  const actions = useRef<{
    deleteField: (name: string) => Promise<void>;
    createFromSelection: (text: string, selection?: unknown) => Promise<void>;
    addOptionFromSelection: (text: string, selection?: unknown) => Promise<void>;
  }>(null!);
  /** Names given to variables whose creation has not reached `fields` yet (sweeps queued back to back). */
  const reserved = useRef(new Set<string>());
  useEffect(() => { for (const n of reserved.current) if (names.has(n)) reserved.current.delete(n); }, [names]);
  const takenNames = () => new Set([...names, ...reserved.current]);

  /**
   * A date line ("ngày … tháng … năm …") or school-year blank becomes one variable placed on each blank:
   * date parts share the tag (dd / MM / yyyy), the form asks for one date, prefilled with today.
   */
  const createDateVariable = async (paragraph: ParagraphText, match: DateMatch) => {
    const { base, label } = suggestedDateName(match);
    const name = uniqueName(base, takenNames());
    reserved.current.add(name);
    await adapter.current!.insertDateVariable({ key: name, label, paragraph, match });
    upsertField(match.kind === "date"
      ? { name, label, type: "date", required: false, confidence: 1, smartType: "current_date" }
      : { name, label, type: "text", required: false, confidence: 1, smartType: "academic_year" });
    return name;
  };

  const scanDates = () => run("Đang tìm ngày tháng…", async () => {
    const found = new Map<string, { paragraph: ParagraphText; match: DateMatch }>();
    for (const paragraph of await adapter.current!.dateParagraphs())
      for (const match of findDatePatterns(paragraph.text)) found.set(`${paragraph.blockId}:${match.start}`, { paragraph, match });
    const candidates: DateCandidate[] = [...found].map(([id, { paragraph, match }]) => ({
      id, kind: match.kind, context: paragraph.text.trim().replace(/\s+/g, " "),
      written: match.kind === "date" ? match.slots.some((s) => s.written) : match.written,
    }));
    setDates({ candidates, found });
    setCollapsed(false);
  });

  const createDates = (ids: string[]) => run("Đang tạo biến ngày…", async () => {
    const chosen = ids.map((id) => dates?.found.get(id)).filter((x): x is { paragraph: ParagraphText; match: DateMatch } => !!x);
    // several blanks in one paragraph: from the last one, so the offsets of the others stay valid
    chosen.sort((a, b) => (a.paragraph.blockId === b.paragraph.blockId ? b.match.start - a.match.start : 0));
    const names: string[] = [];
    for (const { paragraph, match } of chosen) names.push(await createDateVariable(paragraph, match));
    setDates(null);
    toast.success(`Đã tạo ${names.length} biến ngày tháng: ${names.map((n) => `[${n}]`).join(", ")}`);
  }, undefined, { refresh: false });

  /** Sweep = variable created at once (text by default, data source guessed from the label), configured on the right. */
  const createFromSelection = async (text: string, selection?: unknown) => {
    // a sweep anywhere on a date / school-year line takes the whole line
    const paragraph = await adapter.current?.paragraphOf(selection).catch(() => null);
    const match = paragraph ? patternAt(paragraph.text, paragraph.from, paragraph.to) : null;
    if (paragraph && match) {
      return run("Đang tạo biến ngày…", async () => {
        const name = await createDateVariable(paragraph, match);
        setSelected(name);
        setCollapsed(false);
        toast.success(`Đã tạo biến [${name}] cho “${match.text.trim()}”`, {
          description: match.kind === "date" ? "Ngày, tháng, năm điền riêng từng ô; form chỉ hỏi một ngày (mặc định: ngày hiện tại)" : "Điền năm học hiện tại, vd 2026-2027",
          action: { label: "Hoàn tác", onClick: () => void actions.current.deleteField(name) },
        });
      }, undefined, { refresh: false });
    }
    const leader = LEADER_ONLY.test(text);
    const taken = takenNames();
    const draft = leader ? { name: uniqueName("bien_moi", taken), label: "Biến mới", type: "text" as const, confidence: 1 } : suggestField(text, taken);
    reserved.current.add(draft.name);
    const source = leader ? null : suggestSource(draft.label);
    if (source?.smartType) Object.assign(draft, source, { type: typeForSource(source.smartType as SmartType, source.userFieldKey, draft.type) });
    const mode: InsertMode = leader ? "replace" : "after";
    return run("Đang tạo biến…", async () => {
      await adapter.current!.insertVariable({ key: draft.name, label: draft.label, mode, controlType: draft.type === "date" ? "date" : "text", selection });
      upsertField(draft);
      setSelected(draft.name);
      setCollapsed(false);
      toast.success(`Đã tạo biến [${draft.name}]`, {
        description: "Đổi kiểu dữ liệu, nguồn dữ liệu ở cột bên phải · kéo badge để di chuyển",
        action: { label: "Hoàn tác", onClick: () => void actions.current.deleteField(draft.name) },
      });
    }, undefined, { refresh: false });
  };

  /** Sweep in "Ô lựa chọn" mode: the swept text becomes one ☐ option of the current group (a new group first). */
  const addOptionFromSelection = (text: string, selection?: unknown) => run("Đang thêm lựa chọn…", async () => {
    const optionLabel = cleanLabel(text) || text;
    const group = fields.find((f) => f.name === choiceGroup && isChoiceType(f.type));
    if (!group) {
      const name = uniqueName(variableKey(`lua chon ${optionLabel}`), takenNames());
      reserved.current.add(name);
      const optionKey = variableKey(optionLabel);
      await adapter.current!.insertOption({ key: name, label: "Lựa chọn", optionKey, optionLabel, selection });
      upsertField({ name, label: "Lựa chọn", type: "radio", options: [optionLabel], optionKeys: [optionKey], confidence: 1 });
      setChoiceGroup(name);
      setSelected(name);
      toast.success(`Đã tạo nhóm lựa chọn [${name}]`, { description: "Quét tiếp các lựa chọn khác để thêm vào nhóm này." });
      return;
    }
    const optionKey = uniqueName(variableKey(optionLabel), new Set(group.optionKeys ?? []));
    await adapter.current!.insertOption({ key: group.name, label: group.label, optionKey, optionLabel, selection });
    setFields((prev) => prev.map((x) => (x.name !== group.name || (x.optionKeys ?? []).includes(optionKey) ? x
      : { ...x, options: [...(x.options ?? []), optionLabel], optionKeys: [...(x.optionKeys ?? []), optionKey] })));
    setSelected(group.name);
  }, undefined, { refresh: false });

  /**
   * Sweeps run one after another: a sweep made while the previous variable is still being created is queued with
   * its own selection, never dropped. Each job reads the latest component state through `actions`.
   */
  const sweepQueue = useRef<Promise<void>>(Promise.resolve());
  const enqueueSweep = (job: () => Promise<void>) => {
    sweepQueue.current = sweepQueue.current.then(job).catch((e) => console.warn("sweep", e));
  };

  const pendingSweep = useRef<(() => void) | null>(null);
  const pressAt = useRef({ x: 0, y: 0 });

  const onDocumentPointerUp = (e: React.PointerEvent) => {
    const a = adapter.current;
    if (!a || dragGesture.current || e.button !== 0) return;
    const badge = (e.target as HTMLElement).closest<HTMLElement>('[data-sdt-tag^="kltn:"]');
    const create = e.ctrlKey || e.metaKey;
    // The selection is read a moment after the release (SuperDoc finishes it first; when it is late — busy editor,
    // slower browser — a sweep is read again for up to ~0.5 s) or at once when the next press comes sooner, before
    // that press replaces the selection.
    const press = pressAt.current; // replaced by the next press: retries stop there (the selection is no longer ours)
    const swept = Math.hypot(e.clientX - press.x, e.clientY - press.y) > 3;
    let tries = 0;
    let timer = 0;
    const read = async (final = false) => {
      window.clearTimeout(timer);
      pendingSweep.current = null;
      const sel = await a.getSelection().catch(() => null);
      if (swept && !final && (!sel || sel.empty) && ++tries < 12 && pressAt.current === press) {
        pendingSweep.current = () => void read(true);
        timer = window.setTimeout(() => void read(), 40);
        return;
      }
      if (!sel || sel.empty) {
        // a click on a variable that cannot be dragged (table cell, row) still opens it on the right
        if (badge?.dataset.sdtTag) {
          const key = keyOfTag(badge.dataset.sdtTag);
          if (fields.some((f) => f.name === key)) selectField(key, false);
        }
        return;
      }
      if (!create || badge) return; // plain selection: text editing
      if (sel.text.length > 300 || sel.text.includes("\n")) {
        toast.info("Chỉ quét một đoạn chữ ngắn trong một dòng để tạo biến.");
        return;
      }
      const { text, target } = sel;
      if (sweepMode === "choice") enqueueSweep(() => actions.current.addOptionFromSelection(text, target));
      else enqueueSweep(() => actions.current.createFromSelection(text, target));
    };
    pendingSweep.current?.();
    timer = window.setTimeout(() => void read(), 30);
    pendingSweep.current = () => void read(true);
  };

  /** Same variable once more, right after the original: the user drags the copy where the value repeats. */
  const duplicateField = (name: string) => run("Đang nhân bản…", async () => {
    const mine = (await adapter.current!.listVariables()).filter((p) => p.key === name && p.kind === "scalar");
    const original = mine.find((p) => !p.floating) ?? mine[0];
    if (!original) throw new Error("Biến chưa được đặt trong văn bản.");
    await adapter.current!.duplicateVariable(original.id);
  }, `Đã nhân bản [${name}] ngay cạnh biến gốc: kéo bản sao tới chỗ cần lặp lại`);

  // ---------------------------------------------------------------- pictures

  const insertPicture = (type: "signature" | "image") => run("Đang chèn khung…", async () => {
    const base = type === "signature" ? "chu_ky" : "hinh_anh";
    const name = uniqueName(base, new Set(names));
    const label = type === "signature" ? "Chữ ký" : "Hình ảnh";
    const widthPt = type === "signature" ? 150 : 120, heightPt = type === "signature" ? 60 : 120;
    await adapter.current!.insertPictureVariable({ key: name, label: `${label} [${name}]`, widthPt, heightPt, floating: true, wrap: "Square" });
    upsertField({ name, label, type, required: false, confidence: 1, signature: { widthPt } });
    setSelected(name);
  }, type === "signature" ? "Đã chèn ô chữ ký tại con trỏ" : "Đã chèn ô ảnh tại con trỏ");

  const imageOf = (name: string) => images.find((i) => i.name === name);

  // ---------------------------------------------------------------- delete / rename / move

  const deleteField = (name: string) => run("Đang xoá biến…", async () => {
    const f = fields.find((x) => x.name === name);
    // read the document itself: `placed` may not list a variable created a moment ago yet (background refresh)
    const current = await adapter.current!.listVariables();
    const own = current.filter((p) => (f?.type === "table" ? p.tableKey === name : p.key === name && p.kind !== "column"));
    for (const p of own.filter((p) => p.kind !== "column")) await adapter.current!.deleteVariable(p.id);
    setFields((prev) => prev.filter((x) => x.name !== name));
    reserved.current.delete(name); // "Hoàn tác" right after a sweep: the name is free again
    if (selected === name) setSelected(null);
  }, `Đã xoá biến [${name}]`);
  useEffect(() => { actions.current = { deleteField, createFromSelection, addOptionFromSelection }; });

  const renameField = (oldName: string, newName: string) => run("Đang đổi tên…", async () => {
    if (!FIELD_NAME.test(newName)) throw new Error("Tên biến chỉ gồm chữ không dấu, số và dấu gạch dưới.");
    if (names.has(newName)) throw new Error(`Đã có biến ${newName}.`);
    const f = fields.find((x) => x.name === oldName);
    if (!f || f.type === "table") return;
    for (const p of placed.filter((p) => p.key === oldName && (p.kind === "scalar" || p.kind === "option"))) {
      const tag = p.kind === "option" ? `kltn:${newName}:${p.option}` : `kltn:${newName}`;
      await adapter.current!.renameVariable(p.id, tag, p.alias ?? f.label);
    }
    const img = imageOf(oldName);
    if (img) await adapter.current!.setImageName(img.imageId, newName);
    setFields((prev) => prev.map((x) => (x.name === oldName ? { ...x, name: newName } : x)));
    setSelected(newName);
  });

  /** Reloads the editor with a document transformed by the backend (table scan, floating text box). */
  const reloadWith = async (blob: Blob) => {
    // Always a .docx MIME type: SuperDoc does not open a File whose type is empty (a response without Content-Type)
    const next = new File([blob], shown.current?.name ?? docFile?.name ?? "template.docx", { type: DOCX_MIME });
    // Swap the document in the running editor (< 1 s); remount only when that is not possible (~4 s + layout).
    if (await adapter.current?.replaceDocument(next).catch((e) => { console.warn("replaceFile", e); return false; })) return;
    setDocFile(next);
    setReady(false);
    setDocKey((k) => k + 1);
  };

  // the Word file arrives while the editor already runs (started behind the "Tạo biểu mẫu" dialog): swap it in
  useEffect(() => {
    if (!file || file === shown.current || !ready) return;
    shown.current = file;
    setOpening(true);
    void (async () => {
      const next = file.type ? file : new File([file], file.name, { type: DOCX_MIME });
      if (await adapter.current?.replaceDocument(next).catch((e) => { console.warn("replaceFile", e); return false; })) {
        await refresh();
      } else {
        setDocFile(next);
        setReady(false);
        setDocKey((k) => k + 1);
      }
      setOpening(false);
    })();
  }, [file, ready, refresh]);

  const fieldsNow = useRef(fields);
  useEffect(() => { fieldsNow.current = fields; }, [fields]);
  useEffect(() => {
    if (!snapshotRef) return;
    snapshotRef.current = async () => {
      const a = adapter.current;
      if (!a || !ready || !shown.current) return null;
      return { fields: fieldsNow.current, docx: await a.exportDocx() };
    };
    return () => { snapshotRef.current = null; };
  }, [snapshotRef, ready]);

  const isFloating = (name: string) => placed.some((p) => p.key === name && p.kind === "scalar" && p.floating);

  /** Text variable → floating text box (dragged freely, wraps like a picture) or back into the line. */
  const setTextLayout = (name: string, wrap: V3TextWrap, widthPt?: number, at?: { offsetXPt: number; offsetYPt: number }) => run("Đang đổi bố cục…", async () => {
    const mine = placed.filter((p) => p.key === name && p.kind === "scalar");
    const target = mine.find((p) => p.floating) ?? mine[0];
    if (!target) throw new Error("Biến chưa được đặt trong văn bản.");
    if (wrap === "Inline" && !target.floating) return;
    const geometry = target.floating ? null : adapter.current!.measureVariable(target.id);
    const blob = await v3TemplateApi.floatVariable(await adapter.current!.exportDocx(), {
      key: name, controlId: target.id, mode: wrap === "Inline" ? "inline" : "floating",
      wrap: wrap === "Inline" ? undefined : wrap,
      // A placeholder like [ho_va_ten] is far narrower than a real name: open the box at a usable width.
      widthPt: widthPt ?? (geometry ? Math.max(geometry.widthPt, 150) : undefined), heightPt: geometry?.heightPt,
      offsetXPt: at?.offsetXPt ?? geometry?.offsetXPt, offsetYPt: at?.offsetYPt ?? geometry?.offsetYPt,
    });
    setTextWraps((prev) => ({ ...prev, [name]: wrap }));
    await reloadWith(blob);
  }, wrap === "Inline" ? "Biến đã về cùng dòng với chữ" : "Biến đã thành ô nổi: kéo khung trên trang để đặt vị trí tự do");

  /** Painted element → draggable variable (table cells and rows stay in their table; text boxes drag natively). */
  const sourceOf = (target: HTMLElement): DragSource | null => {
    const img = target.closest<HTMLImageElement>(".superdoc-page img");
    const pictureKey = img ? /\[([A-Za-z_][A-Za-z0-9_]*)\]\s*$/.exec(img.alt ?? "")?.[1] : undefined;
    if (img && pictureKey && fields.some((f) => f.name === pictureKey && isPictureType(f.type))) return { kind: "picture", key: pictureKey, element: img };
    const el = target.closest<HTMLElement>('.superdoc-structured-content-inline[data-sdt-tag^="kltn:"]');
    if (!el || el.closest(".superdoc-textbox-shape") || !el.dataset.sdtId) return null;
    const parsed = parseTag(el.dataset.sdtTag);
    if (!parsed || (parsed.kind !== "scalar" && parsed.kind !== "option")) return null;
    return { kind: "inline", id: el.dataset.sdtId, key: parsed.key, element: el };
  };

  const pageScale = (el: Element) => {
    const page = el.closest<HTMLElement>(".superdoc-page");
    return page ? page.getBoundingClientRect().width / (page.offsetWidth || 1) || 1 : 1;
  };

  const handleDrop = (ev: DropEvent) => {
    const { source } = ev;
    const scale = pageScale(source.element);
    if (source.kind === "picture") {
      const img = imageOf(source.key);
      if (!img) return;
      const frameOf = () => document.querySelector<HTMLElement>(`.superdoc-page img[alt$="[${CSS.escape(source.key)}]"]`);
      const scroller = docArea.current!;
      const before = source.element.getBoundingClientRect();
      // where the frame must end up, in document coordinates (immune to scrolling while the change is applied)
      const goal = { x: before.left + scroller.scrollLeft + ev.dx, y: before.top + scroller.scrollTop + ev.dy };
      void run("Đang di chuyển khung…", async () => {
        const a = adapter.current!;
        const floating = img.placement === "floating";
        let shown = frameOf()?.getBoundingClientRect() ?? null;
        if (!floating) await a.floatImage(img.imageId); // a frame "Cùng dòng với chữ" is made free first
        let offset = floating ? await a.imageOffset(img.imageId) : { horizontal: 0, top: 0 };
        let error: { x: number; y: number } | null = floating ? { x: ev.dx / scale, y: ev.dy / scale } : null;
        // Set the offset, look where the frame got painted and correct what the layout changed (text reflowing
        // around the frame can move its anchor paragraph): a few rounds until it sits where it was dropped.
        for (let round = 0; round < 4; round++) {
          if (error) {
            offset = { horizontal: offset.horizontal + error.x, top: offset.top + error.y };
            await a.setImageOffset(img.imageId, offset.horizontal, offset.top);
          }
          // every change is waited for until painted (a frame made floating at offset 0 rarely lands where it was;
          // if it does, the wait just times out)
          const box = await settledBox(frameOf, shown, 1200);
          if (!box) return;
          shown = box;
          error = { x: (goal.x - scroller.scrollLeft - box.left) / scale, y: (goal.y - scroller.scrollTop - box.top) / scale };
          if (Math.abs(error.x) < 1.5 && Math.abs(error.y) < 1.5) return;
        }
      });
      return;
    }
    if (ev.alt) {
      // Alt on release: the variable becomes a floating box placed where it was dropped
      const geometry = adapter.current!.measureVariable(source.id);
      const page = source.element.closest(".superdoc-page");
      if (!geometry || !page) return;
      const toPt = (px: number) => Math.round((px / scale) * 0.75 * 10) / 10;
      const left = ev.x - ev.grabX, top = ev.y - ev.grabY;
      void setTextLayout(source.key, "Square", undefined, {
        offsetXPt: toPt(left - page.getBoundingClientRect().left),
        offsetYPt: geometry.offsetYPt + toPt(top - source.element.getBoundingClientRect().top),
      });
      return;
    }
    if (source.element.contains(document.elementFromPoint(ev.x, ev.y))) return; // dropped onto itself
    const point = textPointAt(ev.x, ev.y);
    if (!point) {
      toast.info("Thả biến vào trong dòng chữ hoặc ô bảng (giữ Alt khi thả để đặt tự do).");
      return;
    }
    if (point.story.storyType !== "body") {
      // SuperDoc only moves content controls inside the document body
      toast.info("Chưa đưa được biến vào text box có sẵn trong file. Giữ Alt khi thả để đặt biến thành ô nổi riêng tại chỗ đó.");
      return;
    }
    void run("Đang di chuyển biến…", async () => {
      await adapter.current!.setCaret(point);
      await adapter.current!.moveVariableToCaret(source.id);
    });
  };

  const dragGesture = useVariableDrag(docArea, {
    enabled: ready && !busy,
    sourceOf,
    onClick: (source) => selectField(source.key, false),
    onDrop: handleDrop,
  });

  /** Text variable → signature/image frame at the same place (floating, dragged on the page). */
  const convertToPicture = (f: FieldSchema, type: "signature" | "image") => run("Đang tạo khung…", async () => {
    const mine = placed.filter((p) => p.key === f.name && p.kind === "scalar");
    if (!mine.length) throw new Error("Biến chưa được đặt trong văn bản.");
    if (mine.some((p) => p.floating)) throw new Error("Chuyển biến về \"Cùng dòng với chữ\" trước khi đổi sang chữ ký/ảnh.");
    const badge = document.querySelector(`.superdoc-structured-content-inline[data-sdt-id="${CSS.escape(mine[0].id)}"]`);
    const box = badge?.getBoundingClientRect();
    const point = box ? textPointAt(box.left + 1, box.top + box.height / 2) : null;
    if (!point) throw new Error("Không xác định được vị trí của biến trên trang.");
    for (const p of mine) await adapter.current!.deleteVariable(p.id);
    await adapter.current!.setCaret(point);
    const widthPt = type === "signature" ? 150 : 120, heightPt = type === "signature" ? 60 : 120;
    const label = type === "signature" ? "Chữ ký" : "Hình ảnh";
    await adapter.current!.insertPictureVariable({ key: f.name, label: `${label} [${f.name}]`, widthPt, heightPt, floating: true, wrap: "Square" });
    upsertField({ ...f, type, smartType: undefined, userFieldKey: undefined, pattern: undefined, format: undefined, signature: { widthPt } });
    setSelected(f.name);
  }, `Đã đổi thành khung ${type === "signature" ? "chữ ký" : "ảnh"}: kéo khung trên trang để đặt vị trí`);

  const changeField = (name: string, patch: Partial<FieldSchema>) => {
    const f = fields.find((x) => x.name === name);
    if (f && patch.type && isPictureType(patch.type) && !isPictureType(f.type)) {
      void convertToPicture(f, patch.type as "signature" | "image");
      return;
    }
    updateField(name, patch);
  };

  // ---------------------------------------------------------------- tables

  const scanTables = () => run("Đang phân tích bảng…", async () => {
    const analysis = await v3TemplateApi.analyze(await adapter.current!.exportDocx());
    setTables(analysis.tables);
    const edits: typeof tableEdits = {};
    for (const t of analysis.tables.filter((t) => t.dataTable)) {
      const existing = fields.find((f) => f.name === t.tableKey && f.type === "table");
      edits[t.index] = {
        key: t.tableKey,
        columns: t.columns.map((c) => ({ gridStart: c.gridStart, key: c.key, label: existing?.columns?.find((x) => x.name === c.key)?.label ?? c.label })),
      };
    }
    setTableEdits(edits);
    if (!analysis.tables.some((t) => t.dataTable)) toast.info("Không có bảng nào có viền ngoài đầy đủ (bảng dữ liệu).");
  });

  const applyTables = (indexes: number[]) => run("Đang tạo biến cho bảng…", async () => {
    let blob = await adapter.current!.exportDocx();
    const updates: FieldSchema[] = [];
    for (const index of indexes) {
      const t = tables?.find((x) => x.index === index);
      const edit = tableEdits[index];
      if (!t || !edit) continue;
      for (const c of edit.columns) if (!FIELD_NAME.test(c.key)) throw new Error(`Tên cột không hợp lệ: ${c.key}`);
      if (!FIELD_NAME.test(edit.key)) throw new Error(`Tên bảng không hợp lệ: ${edit.key}`);
      blob = await v3TemplateApi.applyTable(blob, index, edit.key, edit.columns);
      updates.push(tableField(t, t.scanned ? t.tableKey : edit.key, edit.columns, fields.find((f) => f.name === t.tableKey)));
    }
    setFields((prev) => [...prev.filter((f) => !updates.some((u) => u.name === f.name)), ...updates]);
    await reloadWith(blob);
    setTables(null);
  }, "Đã tạo biến cho bảng. Tài liệu được tải lại.");

  // ---------------------------------------------------------------- check & save

  const check = async (): Promise<string[]> => {
    const issues: string[] = [];
    if (!fields.length) issues.push("Chưa có biến nào.");
    for (const name of unplaced) issues.push(`Biến [${name}] chưa có vị trí trong văn bản.`);
    for (const f of fields) {
      if (!f.label.trim()) issues.push(`Biến [${f.name}] chưa có nhãn.`);
      if (f.type === "select" && !(f.options ?? []).length) issues.push(`Danh sách chọn [${f.name}] chưa có lựa chọn.`);
      if (isPictureType(f.type) && !imageOf(f.name)) issues.push(`Ô ảnh [${f.name}] không còn khung ảnh.`);
    }
    try {
      const analysis = await v3TemplateApi.analyze(await adapter.current!.exportDocx());
      issues.push(...analysis.problems);
      for (const t of analysis.tables) if (t.dataTable && !t.scanned) issues.push(`Bảng ${t.index + 1} có viền nhưng chưa quét biến (bỏ qua nếu là bảng tĩnh).`);
    } catch (e) {
      issues.push(isNetworkError(e) ? serverDown() : `Không kiểm tra được cấu trúc bảng: ${describeError(e)}`);
    }
    return issues;
  };

  const save = () => run("Đang lưu…", async () => {
    const issues = await check();
    const blocking = issues.filter((i) => !i.includes("bỏ qua nếu"));
    if (blocking.length) {
      setReport(issues);
      setCollapsed(false);
      throw new Error(`Chưa thể lưu: ${blocking[0]}${blocking.length > 1 ? ` (và ${blocking.length - 1} vấn đề khác, xem cột bên phải)` : ""}`);
    }
    await onSave(fields.map((f) => (f.type === "select" ? f : { ...f, options: isChoiceType(f.type) ? f.options : undefined, optionKeys: isChoiceType(f.type) ? f.optionKeys : undefined })), await adapter.current!.exportDocx());
  });

  // ---------------------------------------------------------------- render

  const occurrences = (name: string) => placed.filter((p) => p.key === name && (p.kind === "scalar" || p.kind === "option"));

  return (
    <div className={`kltn-v3-editor grid h-[calc(100vh-170px)] min-h-[640px] grid-cols-1 gap-3 ${collapsed ? "lg:grid-cols-[1fr_48px]" : "lg:grid-cols-[1fr_400px]"}`}>
      <style>{EDITOR_CSS + css}</style>
      <section className="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-3 py-2" data-editor-actions>
          <div role="radiogroup" aria-label="Chế độ quét" className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs" data-sweep-mode={sweepMode}>
            <span className="px-1.5 text-slate-500" title="Bôi đen không giữ Ctrl là sửa chữ bình thường">Ctrl + quét chữ:</span>
            {([["variable", "Tạo biến", MousePointerClick], ["choice", "Ô lựa chọn ☐", SquareCheck]] as const).map(([mode, text, Icon]) => (
              <button key={mode} type="button" role="radio" aria-checked={sweepMode === mode} onMouseDown={(e) => e.preventDefault()}
                onClick={() => { setSweepMode(mode); if (mode === "choice") setChoiceGroup(""); }}
                className={`flex items-center gap-1 rounded-md px-2 py-1 ${sweepMode === mode ? "bg-white font-semibold text-[#21409A] shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                <Icon className="size-3.5" />{text}
              </button>
            ))}
          </div>
          <span aria-hidden className="hidden h-6 w-px bg-slate-200 sm:block" />
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onMouseDown={(e) => e.preventDefault()} onClick={() => insertPicture("signature")}><PenLine className="size-4 text-emerald-600" />Ô chữ ký</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onMouseDown={(e) => e.preventDefault()} onClick={() => insertPicture("image")}><ImageIcon className="size-4 text-teal-600" />Ô ảnh</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={scanTables}><Table2 className="size-4 text-cyan-700" />Quét bảng</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={scanDates} data-scan-dates><CalendarDays className="size-4 text-[#21409A]" />Ngày tháng</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={() => void check().then((r) => { setReport(r); setCollapsed(false); })}><ListChecks className="size-4" />Kiểm tra</Button>
            <Button size="sm" className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={!ready || !!busy || saving} onClick={save} data-save-template>
              <CheckCircle2 className="size-4" />{saving ? "Đang lưu…" : "Lưu mẫu"}
            </Button>
          </div>
        </div>
        {(!ready || opening) && (
          <div role="status" aria-live="polite" data-editor-loading className="absolute inset-x-0 top-12 z-20 flex justify-center">
            <span className="mt-16 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow">
              <span className="size-4 animate-spin rounded-full border-2 border-[#21409A] border-t-transparent" />Đang mở file Word…
            </span>
          </div>
        )}
        {busy && <div role="status" className="absolute right-3 top-14 z-20 rounded bg-slate-900/80 px-3 py-1 text-xs text-white">{busy}</div>}
        <div ref={docArea} className="min-h-0 flex-1 overflow-auto" onPointerUp={onDocumentPointerUp} onPointerDownCapture={(e) => { pendingSweep.current?.(); pressAt.current = { x: e.clientX, y: e.clientY }; }}>
          <SuperDocEditor
            key={docKey}
            document={docFile ?? undefined}
            documentMode="editing"
            modules={SUPERDOC_MODULES}
            ui={SUPERDOC_UI_VI}
            onReady={({ superdoc }) => {
              adapter.current = new SuperDocAdapter(superdoc as unknown as SuperDoc);
              if (import.meta.env.DEV) (window as unknown as { __kltnSuperdoc?: unknown }).__kltnSuperdoc = superdoc; // tests / debugging
              setReady(true);
              void refresh();
            }}
            onEditorUpdate={() => { scheduleRefresh(); if (shown.current) onDirty?.(); }}
            onException={(e) => console.warn("SuperDoc", e)}
          />
        </div>
      </section>

      <PanelFrame count={fields.length} collapsed={collapsed} onCollapse={() => setCollapsed((c) => !c)}>
        {report && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
            <div className="mb-1 flex items-center justify-between font-semibold text-amber-900">
              Kết quả kiểm tra<button type="button" aria-label="Đóng" onClick={() => setReport(null)}><X className="size-4" /></button>
            </div>
            {report.length
              ? <ul className="list-disc space-y-1 pl-5 text-amber-900">{report.map((r) => <li key={r}>{r}</li>)}</ul>
              : <p className="text-emerald-700">Không phát hiện vấn đề. Có thể lưu.</p>}
          </div>
        )}

        {sweepMode === "choice" && (
          <ChoiceSweepCard groups={fields.filter((f) => isChoiceType(f.type))} value={choiceGroup} onChange={setChoiceGroup} onClose={() => setSweepMode("variable")} />
        )}

        {dates && (
          <DateScanCard key={dates.candidates.map((c) => c.id).join()} candidates={dates.candidates} busy={!!busy} onCreate={createDates} onClose={() => setDates(null)} />
        )}

        {tables && (
          <TablePanel tables={tables} edits={tableEdits} busy={!!busy} onEdit={setTableEdits} onApply={applyTables} onClose={() => setTables(null)} />
        )}

        {selectedField && (
          <FieldEditor
            key={selectedField.name}
            field={selectedField}
            image={imageOf(selectedField.name)}
            occurrences={occurrences(selectedField.name)}
            textWrap={isFloating(selectedField.name) ? textWraps[selectedField.name] ?? "Square" : "Inline"}
            onTextLayout={(wrap, widthPt) => setTextLayout(selectedField.name, wrap, widthPt)}
            busy={!!busy}
            onChange={(patch) => changeField(selectedField.name, patch)}
            onRename={(n) => renameField(selectedField.name, n)}
            onDelete={() => deleteField(selectedField.name)}
            onDuplicate={() => duplicateField(selectedField.name)}
            onReveal={(id) => adapter.current?.revealVariable(id)}
            onClose={() => setSelected(null)}
            onWrap={(imageId, wrap) => run("Đang đổi bố cục…", () => adapter.current!.setImageWrap(imageId, wrap))}
            onResize={(imageId, wPt, hPt) => run("Đang đổi kích thước…", async () => {
              await adapter.current!.setImageSize(imageId, Math.round(wPt * PX_PER_PT), Math.round(hPt * PX_PER_PT));
              updateField(selectedField.name, { signature: { ...selectedField.signature, widthPt: wPt } });
            })}
          />
        )}

        <FieldList fields={fields} placed={placed} selected={selected} onSelect={(n) => selectField(n)} onDelete={deleteField} />
      </PanelFrame>
    </div>
  );
}
