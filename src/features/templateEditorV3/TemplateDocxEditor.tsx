import { tableEditError } from "./tableScan";
import { SourceRoundContext } from "./SourceConfiguration";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { SuperDocEditor } from "@superdoc-dev/react";
import "@superdoc-dev/react/style.css";
import type { SuperDoc } from "superdoc";
import { toast } from "sonner";
import { Calculator, CalendarDays, CheckCircle2, ChevronDown, ImageIcon, Layers, ListChecks, MousePointerClick, PenLine, Plus, ScanSearch, SquareCheck, Table2, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/utils";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import type { FieldSchema, V3TextWrap } from "@/services/formTemplate.types";
import { FIELD_NAME, uniqueName, variableKey } from "@/lib/variableNames";
import { parseTag, type DocxEditorAdapter, type InsertMode, type PlacedImage, type PlacedVariable } from "./adapter";
import { SuperDocAdapter } from "./superDocAdapter";
import { v3TemplateApi, type V3TableAnalysis } from "./api";
import { badgeCss, changeFieldAt, cleanLabel, fieldAt, fieldEntries, isChoiceType, isPictureType, placedPath, reconcile, suggestField, tableField } from "./fields";
import { ChoiceSweepCard, DateScanCard, FieldEditor, FieldList, PanelFrame, RepeatGroupEditor, TablePanel, type DateCandidate, type TableEdits } from "./VariablePanel";
import { findDatePatterns, patternAt, suggestedDateName, type DateMatch } from "./datePatterns";
import type { ParagraphText } from "./adapter";
import { textPointAt } from "./hitTest";
import { SUPERDOC_UI_VI, translateSuperdocUi } from "./superdocVi";
import { useVariableDrag, type DragSource, type DropEvent } from "./useVariableDrag";
import { suggestSource, typeForSource, type SmartType } from "./sources";
import { useRepeatGroupOutlines } from "./useRepeatGroupOutlines";
import { entriesFor, fieldFromEntry, isListEntry, isSignatureEntry, suggestEntry, systemColumn, useDataCatalog, type CatalogEntry } from "./eesCatalog";
import { ScoreSheetPanel } from "./ScoreSheetPanel";
import type { CellSpec } from "./scoreSheet";
import { SignFlowCard } from "./SmartDataFields";
import { EesEditorContext, type EesEditor } from "./eesEditorContext";

export interface TemplateDocxEditorProps {
  roundId?: string;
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
  /**
   * Đánh giá viên chức / thi đua: "Tạo biến" hỏi lấy dữ liệu từ đâu — "Dữ liệu thông minh" của hệ thống (danh mục EES, ưu tiên dữ liệu
   * trang của chức năng `slot` gửi) hoặc người điền tự nhập; ô chữ ký cấu hình được người ký và thứ tự ký.
   * Không truyền = hành vi của mẫu sáng kiến.
   */
  ees?: { slot?: string };
}

/** The document being edited and its variables; null while no Word file is shown yet. */
export type EditorSnapshot = () => Promise<{ fields: FieldSchema[]; docx: Blob } | null>;

/**
 * What Shift + sweeping (selecting text with the mouse while holding Shift) does: create a variable or add a ☐ option.
 * A plain selection is left to text editing (bold, retype, delete…).
 */
type SweepMode = "variable" | "choice" | "repeat";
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
const serverDown = () => COMMON_UI_MESSAGES.serverUnreachable;

/** Message shown for a failed action: the server's own message, or a plain explanation when it cannot be reached. */
function describeError(e: unknown): string {
  if (isNetworkError(e)) return serverDown();
  return getErrorMessage(e, COMMON_UI_MESSAGES.actionFailed);
}
const PX_PER_PT = 96 / 72;

export function TemplateDocxEditor({ roundId, file, initialFields, saving, onSave, onDirty, snapshotRef, ees }: TemplateDocxEditorProps) {
  const catalogQuery = useDataCatalog(!!ees);
  const dataCatalog = catalogQuery.data;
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
  const sections = [...new Set(fields.map((f) => f.section?.trim()).filter((s): s is string => !!s))];
  /** "Luồng ký": bảng thứ tự các ô chữ ký đang mở. */
  const [showFlow, setShowFlow] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [sweepMode, setSweepMode] = useState<SweepMode>("variable");
  /** option group the next swept ☐ goes into ("" = start a new group) */
  const [choiceGroup, setChoiceGroup] = useState("");
  /** "Ngày tháng" scan: blanks found in the document, waiting for the user to pick */
  const [dates, setDates] = useState<{ candidates: DateCandidate[]; found: Map<string, { paragraph: ParagraphText; match: DateMatch }> } | null>(null);
  const [tables, setTables] = useState<V3TableAnalysis[] | null>(null);
  /** "Bảng chấm điểm": tables of the document while the score-sheet panel is open */
  const [scoreTables, setScoreTables] = useState<V3TableAnalysis[] | null>(null);
  // the variable panel is resizable (table scans need room); remembered per browser
  const [panelWidth, setPanelWidth] = useState(() => { try { return Number(localStorage.getItem("kltn.v3.panel-w")) || 400; } catch { return 400; } });
  const resizePanel = (w: number) => {
    const next = Math.round(Math.min(Math.max(w, 320), window.innerWidth * 0.6));
    setPanelWidth(next);
    try { localStorage.setItem("kltn.v3.panel-w", String(next)); } catch { /* width just isn't remembered */ }
  };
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
  useRepeatGroupOutlines(docArea, ready);
  const activeMutations = useRef(0);
  const historyRefresh = useRef(false);
  const seenVariables = useRef(new Set<string>());
  const fieldArchive = useRef(new Map<string, { field: FieldSchema; index: number }>());
  const controlArchive = useRef(new Map<string, { field: FieldSchema; index: number }>());
  useEffect(() => {
    const configured = new Map(fieldEntries(fields).map(({ path, field, index }) => [path, { field: structuredClone(field), index }]));
    for (const [name, saved] of configured) fieldArchive.current.set(name, saved);
    for (const variable of placed) {
      if (variable.kind === "column") continue;
      const saved = configured.get(placedPath(variable));
      if (saved) controlArchive.current.set(variable.id, saved);
    }
  }, [fields, placed]);

  const refresh = useCallback(async (immediate = false) => {
    const a = adapter.current;
    if (!a || activeMutations.current || (!immediate && historyRefresh.current)) return;
    if (immediate) {
      historyRefresh.current = true;
      window.clearTimeout(refreshTimer.current);
    }
    const seq = ++refreshSeq.current;
    try {
      // History replay also schedules an editor update. Read after that update, and keep its background
      // refresh from overtaking this one and silently dropping the restored field configuration.
      if (immediate) await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const [vars, imgs] = await Promise.all([a.listVariables(), a.listImages()]);
      if ((!immediate && seq !== refreshSeq.current) || activeMutations.current) return;
      // typing refreshes after every pause: re-render the panel and badge styles only when the variables changed
      const snapshot = JSON.stringify([vars, imgs]);
      if (!immediate && snapshot === lastSnapshot.current) return;
      lastSnapshot.current = snapshot;
      const present = new Set(vars.flatMap((variable) => variable.kind === "column" ? [] : [placedPath(variable)]));
      const previouslySeen = new Set(seenVariables.current);
      for (const name of present) seenVariables.current.add(name);
      const archived = new Map(fieldArchive.current);
      const archivedControls = new Map(controlArchive.current);
      const applySnapshot = () => {
        setPlaced(vars);
        setImages(imgs);
        setFields((prev) => {
          // Keep intentionally unplaced fields, but remove fields whose last document occurrence was deleted.
          const next = prev.filter((field) => present.has(field.name) || !previouslySeen.has(field.name));
          const names = new Set(next.map((field) => field.name));
          const restored = [...present].filter((name) => !name.includes(".") && !names.has(name)).flatMap((name) => {
            // A deleted name may have been reused for another type; restore the original control's configuration.
            const original = vars.find((variable) => variable.kind !== "column" && placedPath(variable) === name && archivedControls.has(variable.id));
            const saved = original ? archivedControls.get(original.id) : archived.get(name);
            return saved ? [{ ...saved, field: { ...saved.field, name } }] : [];
          }).sort((a, b) => a.index - b.index);
          for (const saved of restored) next.splice(Math.min(saved.index, next.length), 0, structuredClone(saved.field));
          const savedFields = new Map([...archived].map(([path, saved]) => [path, saved.field]));
          for (const variable of vars) {
            const saved = archivedControls.get(variable.id);
            if (saved) savedFields.set(placedPath(variable), { ...saved.field, name: variable.key });
          }
          return reconcile(next, vars, savedFields, previouslySeen).fields;
        });
        setSelected((name) => name && previouslySeen.has(name) && !present.has(name) ? null : name);
      };
      if (immediate) flushSync(applySnapshot);
      else applySnapshot();
    } catch (e) {
      if (immediate) throw e;
      console.warn("refresh variables", e);
    } finally {
      if (immediate) historyRefresh.current = false;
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
  const names = useMemo(() => new Set(fieldEntries(fields).map(({ field }) => field.name)), [fields]);
  const selectedField = selected ? fieldAt(fields, selected) ?? null : null;
  const selectedGroup = selected ? fields.find((f) => f.type === "repeat" && f.name === selected.split(".")[0]) : undefined;
  const css = useMemo(() => badgeCss(fields, selected), [fields, selected]);

  /** Runs an editor change with a status label. `refresh: false` = the variable list updates in the background. */
  const run = async (label: string, action: () => Promise<void>, success?: string, opts: { refresh?: boolean; immediate?: boolean } = {}) => {
    if (!adapter.current) return;
    setBusy(label);
    // a background refresh must not land in the middle of this change (it would bring back what the change removes)
    window.clearTimeout(refreshTimer.current);
    refreshSeq.current++;
    try {
      activeMutations.current++;
      try {
        await action();
      } finally {
        activeMutations.current--;
      }
      if (success) toast.success(success);
      if (opts.refresh === false) scheduleRefresh();
      else await refresh(opts.immediate);
      onDirty?.();
    } catch (e) {
      console.warn(label, e);
      toast.error(describeError(e));
    } finally {
      setBusy(null);
    }
  };

  /** Insert or replace by name: the auto-refresh may already have registered the control as a plain text field. */
  const upsertField = async (f: FieldSchema) => {
    const variables = await adapter.current!.listVariables();
    const owner = variables.find((p) => p.key === f.name && p.groupKey)?.groupKey;
    setFields((prev) => owner ? prev.map((group) => group.name === owner
      ? { ...group, columns: [...(group.columns ?? []).filter((child) => child.name !== f.name), f] } : group)
      : [...prev.filter((x) => x.name !== f.name), f]);
    return owner ? `${owner}.${f.name}` : f.name;
  };

  const updateField = (name: string, patch: Partial<FieldSchema>) => {
    setFields((prev) => changeFieldAt(prev, name, (f) => ({ ...f, ...patch })));
    onDirty?.();
  };

  // ---------------------------------------------------------------- sweep → variable

  /** Variable key of a painted content control: kltn:key, kltn:key:option, kltn:table.col, kltn:table:tableKey. */
  const keyOfTag = (tag: string) => {
    const parsed = parseTag(tag);
    return parsed?.tableKey ?? parsed?.key ?? "";
  };

  const selectField = (name: string, reveal = true) => {
    setSelected(name);
    setCollapsed(false);
    if (!reveal) return;
    const f = fieldAt(fields, name);
    const first = placed.find((p) => (f?.type === "table" ? p.tableKey === name : placedPath(p) === name));
    if (first) adapter.current?.revealVariable(first.id);
  };

  /** Latest actions for callbacks that outlive a render (the "Hoàn tác" button of a toast). */
  const actions = useRef<{
    deleteField: (name: string) => Promise<void>;
    createFromSelection: (text: string, selection?: unknown) => Promise<void>;
    addOptionFromSelection: (text: string, selection?: unknown) => Promise<void>;
    createRepeatGroup: (selection?: unknown) => Promise<void>;
    changeHistory: (redo: boolean) => Promise<void>;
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
    const path = await upsertField(match.kind === "date"
      ? { name, label, type: "date", required: false, confidence: 1, smartType: "current_date" }
      : { name, label, type: "text", required: false, confidence: 1, smartType: "academic_year" });
    return path;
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
  /**
   * Đánh giá viên chức: biến lấy một mục "Dữ liệu thông minh". Mục không tham số dùng lại một biến cho mọi chỗ đặt;
   * mục có tham số (danh sách theo mốc…) mỗi lần là một biến riêng và mở cột phải để chọn tham số.
   */
  const createFromEntry = (entry: CatalogEntry, selection?: unknown) => {
    const signature = isSignatureEntry(entry);
    const reuse = entry.params?.length ? undefined
      : fieldEntries(fields).find(({ field }) => field.source?.kind === "system" && field.source.key === entry.key && !field.source.params)?.field;
    // mã biến tiếng Việt viết tắt của danh mục (ho_ten, nam_hoc…)
    const name = reuse?.name ?? uniqueName(entry.code ?? (variableKey(entry.key) || "bien"), takenNames());
    reserved.current.add(name);
    return run("Đang tạo biến…", async () => {
      await adapter.current!.insertVariable({ key: name, label: entry.label, mode: "replace", controlType: "text", selection });
      const v = (await adapter.current!.listVariables()).filter((p) => p.key === name && p.kind === "scalar" && !p.floating).at(-1);
      if (!v) throw new Error("Không tìm thấy biến vừa đặt.");
      if (signature) await pictureAtVariable(v.id, [v.id], name, "signature"); // V3 lưu ô chữ ký dạng khung ảnh
      else await caretAfterVariable(v.id); // bỏ chọn biến vừa thay: lượt "Shift + quét" kế tiếp không nối từ biến này
      if (!reuse) {
        const path = await upsertField(fieldFromEntry(entry, name, signatureFieldNames()));
        setSelected(path); setCollapsed(false); // cột phải: ô "Dữ liệu của biến" để đổi, tham số nếu có
      }
      toast.success(reuse ? `Đã đặt thêm “${entry.label}”` : `Đã tạo biến “${entry.label}”`, {
        description: entry.params?.length ? "Chọn danh hiệu / mốc… ở cột bên phải" : entry.server ? "Hệ thống tự lấy khi điền" : "Trang của chức năng gửi kèm khi xuất",
      });
    }, undefined, { refresh: false });
  };

  const signatureFieldNames = () => fieldEntries(fields).filter(({ field }) => field.type === "signature").map(({ field }) => field.name);

  /** Đổi dữ liệu của biến có sẵn sang một mục danh mục (bảng: cột giữ tên trong Word, nối lần lượt với cột của danh sách). */
  const applyEntry = (path: string, entry: CatalogEntry) => {
    const f = fieldAt(fields, path);
    if (!f) return;
    const made = fieldFromEntry(entry, f.name, signatureFieldNames());
    if (f.type === "table") {
      const cols = entry.columns ?? [];
      updateField(path, { source: made.source, columns: (f.columns ?? []).map((c, i) => cols[i] ? { ...systemColumn(cols[i], c.name), label: c.label } : { ...c, source: undefined }) });
    } else {
      updateField(path, { source: made.source, type: f.type === "signature" || f.type === "image" ? f.type : made.type, smartType: undefined, userFieldKey: undefined,
        preset: undefined, pattern: undefined, min: undefined, max: undefined, format: undefined, options: undefined, optionKeys: undefined,
        ...(f.label === f.name || !f.label ? { label: entry.label } : {}) });
    }
  };

  /** Ô "Dữ liệu của biến": biến ở `path` lấy mục danh mục `key`. */
  const applyEntryKey = (path: string, key: string) => {
    const entry = dataCatalog?.entries.find((e) => e.key === key);
    if (entry) applyEntry(path, entry);
  };

  const createFromSelection = async (text: string, selection?: unknown, manual = false) => {
    if (ees && !manual) {
      // vùng chọn còn nằm trên chữ "[mã]" của biến vừa tạo (kiểu thay thế) — không phải lượt quét mới
      if (/^\[[A-Za-z0-9_.]+\]$/.test(text.trim())) return;
      // "{tenBien}" / "{%tenBien}" của "File có biến" → khớp thẳng mã danh mục; chữ khác → hỏi lấy dữ liệu từ đâu
      const token = text.trim().replace(/^\{[%#/]?|\}$/g, "").toLowerCase();
      // khớp mã danh mục hoặc nhãn quét trùng nhãn một mục → lấy dữ liệu hệ thống; còn lại là biến người điền nhập.
      // Cả hai mở cột phải, đổi bằng ô "Dữ liệu của biến".
      const usable = dataCatalog ? entriesFor(dataCatalog, ees.slot).filter((e) => !isListEntry(e) && !isSignatureEntry(e)) : [];
      const hit = usable.find((e) => e.key.toLowerCase() === token) ?? suggestEntry(text, usable);
      if (hit) return createFromEntry(hit, selection);
      return createFromSelection(text, selection, true);
    }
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
    // mẫu đánh giá viên chức: nguồn chọn ở ô "Dữ liệu của biến", không đoán nguồn kiểu mẫu sáng kiến
    const source = leader || ees ? null : suggestSource(draft.label);
    if (source?.smartType) Object.assign(draft, source, { type: typeForSource(source.smartType as SmartType, source.userFieldKey, draft.type) });
    const mode: InsertMode = leader ? "replace" : "after";
    return run("Đang tạo biến…", async () => {
      await adapter.current!.insertVariable({ key: draft.name, label: draft.label, mode, controlType: draft.type === "date" ? "date" : "text", selection });
      const path = await upsertField(draft);
      setSelected(path);
      setCollapsed(false);
      toast.success(`Đã tạo biến [${draft.name}]`, {
        description: "Đổi kiểu dữ liệu, nguồn dữ liệu ở cột bên phải · kéo badge để di chuyển",
        action: { label: "Hoàn tác", onClick: () => void actions.current.deleteField(path) },
      });
    }, undefined, { refresh: false });
  };

  const createRepeatGroup = (selection?: unknown) => run("Đang tạo nhóm lặp lại…", async () => {
    const name = uniqueName("nhom_lap_lai", takenNames());
    const before = await adapter.current!.listVariables();
    await adapter.current!.insertRepeatGroup({ key: name, label: "Nhóm lặp lại", selection });
    const variables = await adapter.current!.listVariables();
    const members = new Set(variables.filter((p) => p.groupKey === name).map((p) => p.key));
    const children = fields.filter((f) => members.has(f.name));
    setFields((prev) => [...prev.filter((f) => !members.has(f.name) || variables.some((p) => !p.groupKey && p.key === f.name)),
      { name, label: "Nhóm lặp lại", type: "repeat", repeatable: true, columns: children, confidence: 1 }]);
    // The controls keep their IDs; the archive can restore their schema when wrapping is undone.
    for (const p of before) {
      const f = fieldAt(fields, placedPath(p));
      if (f) controlArchive.current.set(p.id, { field: structuredClone(f), index: fields.indexOf(f) });
    }
    setSelected(name);
    setCollapsed(false);
    setSweepMode("variable");
  });

  /** Sweep in "Ô lựa chọn" mode: the swept text becomes one ☐ option of the current group (a new group first). */
  const addOptionFromSelection = (text: string, selection?: unknown) => run("Đang thêm lựa chọn…", async () => {
    const optionLabel = cleanLabel(text) || text;
    const group = fieldAt(fields, choiceGroup);
    if (!group) {
      const name = uniqueName(variableKey(`lua chon ${optionLabel}`), takenNames());
      reserved.current.add(name);
      const optionKey = variableKey(optionLabel);
      await adapter.current!.insertOption({ key: name, label: "Lựa chọn", optionKey, optionLabel, selection });
      const path = await upsertField({ name, label: "Lựa chọn", type: "radio", options: [optionLabel], optionKeys: [optionKey], confidence: 1 });
      setChoiceGroup(path);
      setSelected(path);
      toast.success(`Đã tạo nhóm lựa chọn [${name}]`, { description: "Quét tiếp các lựa chọn khác để thêm vào nhóm này." });
      return;
    }
    const optionKey = uniqueName(variableKey(optionLabel), new Set(group.optionKeys ?? []));
    await adapter.current!.insertOption({ key: group.name, label: group.label, optionKey, optionLabel, selection });
    setFields((prev) => changeFieldAt(prev, choiceGroup, (x) => (x.optionKeys ?? []).includes(optionKey) ? x
      : { ...x, options: [...(x.options ?? []), optionLabel], optionKeys: [...(x.optionKeys ?? []), optionKey] }));
    setSelected(choiceGroup);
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
  const keyboardVariable = useRef<string | null>(null);
  const lastSweep = useRef<string | null>(null);

  const onDocumentPointerUp = (e: React.PointerEvent) => {
    const a = adapter.current;
    if (!a || dragGesture.current || e.button !== 0) return;
    const badge = (e.target as HTMLElement).closest<HTMLElement>('[data-sdt-tag^="kltn:"]');
    const create = e.shiftKey;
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
      if (!swept && badge?.dataset.sdtTag) {
        const variable = placed.find((p) => p.id === badge.dataset.sdtId);
        const key = variable ? placedPath(variable) : keyOfTag(badge.dataset.sdtTag);
        if (fieldAt(fields, key)) selectField(key, false);
      }
      if (!sel || sel.empty) {
        return;
      }
      if (!create) { lastSweep.current = null; return; } // plain selection: text editing
      // Giữ Shift rồi bấm (không quét) hoặc vùng chọn cũ được đọc lại → không tạo biến lần hai
      if (!swept) return;
      const sweepKey = JSON.stringify(sel.target ?? sel.text);
      if (lastSweep.current === sweepKey) return;
      lastSweep.current = sweepKey;
      if (sweepMode === "repeat") {
        enqueueSweep(() => actions.current.createRepeatGroup(sel.target));
        return;
      }
      if (badge && parseTag(badge.dataset.sdtTag)?.kind !== "repeat") return;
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
    const mine = (await adapter.current!.listVariables()).filter((p) => placedPath(p) === name && p.kind === "scalar");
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
    const path = await upsertField({ name, label, type, required: false, confidence: 1, signature: { widthPt } });
    setSelected(path);
  }, type === "signature" ? "Đã chèn ô chữ ký tại con trỏ" : "Đã chèn ô ảnh tại con trỏ");

  const imageOf = (name: string) => images.find((i) => i.name === name);

  // ---------------------------------------------------------------- delete / rename / move

  const deleteField = (name: string) => run("Đang xoá biến…", async () => {
    const f = fieldAt(fields, name);
    const index = fieldEntries(fields).find((entry) => entry.path === name)?.index ?? 0;
    if (f) fieldArchive.current.set(name, { field: structuredClone(f), index });
    // read the document itself: `placed` may not list a variable created a moment ago yet (background refresh)
    const current = await adapter.current!.listVariables();
    const own = current.filter((p) => (f?.type === "table" ? p.tableKey === name : placedPath(p) === name && p.kind !== "column"));
    if (f) {
      for (const variable of own.filter((p) => p.kind !== "column")) {
        controlArchive.current.set(variable.id, { field: structuredClone(f), index });
      }
    }
    await adapter.current!.deleteVariables(own.filter((p) => p.kind !== "column").map((p) => p.id));
    setFields((prev) => changeFieldAt(prev, name, () => null));
    reserved.current.delete(name); // "Hoàn tác" right after a sweep: the name is free again
    if (selected === name || selected?.startsWith(`${name}.`)) setSelected(null);
    docArea.current?.focus({ preventScroll: true });
  }, `Đã xoá biến [${name}]`);
  const changeHistory = (redo: boolean) => run(redo ? "Đang làm lại…" : "Đang hoàn tác…", async () => {
    keyboardVariable.current = null;
    if (redo) await adapter.current!.redo();
    else await adapter.current!.undo();
  }, undefined, { immediate: true });
  useEffect(() => { actions.current = { deleteField, createFromSelection, addOptionFromSelection, createRepeatGroup, changeHistory }; });

  useEffect(() => {
    if (!ready) return;
    const onPointerDown = (event: PointerEvent) => {
      keyboardVariable.current = null;
      const area = docArea.current;
      const target = event.target;
      if (busy || event.button !== 0 || !(target instanceof Element) || !area?.contains(target)) return;
      const badge = target.closest<HTMLElement>('[data-sdt-tag^="kltn:"]');
      const parsed = parseTag(badge?.dataset.sdtTag);
      const image = target.closest<HTMLImageElement>(".superdoc-page img");
      const imageKey = image ? /\[([A-Za-z_][A-Za-z0-9_]*)\]\s*$/.exec(image.alt ?? "")?.[1] : undefined;
      const variable = placed.find((p) => p.id === badge?.dataset.sdtId);
      const key = parsed && (parsed.kind === "scalar" || parsed.kind === "option") ? variable ? placedPath(variable) : parsed.key : imageKey;
      if (!key || !fieldAt(fields, key) || fieldAt(fields, key)?.type === "table") return;
      keyboardVariable.current = key;
      // Text controls keep the editor's native selection; their click selects the content below.
      if (image) area.focus({ preventScroll: true });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const area = docArea.current;
      const inEditor = target instanceof Element && area?.closest(".kltn-v3-editor")?.contains(target);
      // SuperDoc's hidden IME textarea is the document keyboard target, not a configuration input.
      const typingInInput = target instanceof Element && !!target.closest("input, textarea, select")
        && !target.closest("[data-v2-ime-host]");
      // Chrome gửi keydown không có key khi chọn gợi ý (datalist / tự điền) → bỏ qua
      if (typeof event.key !== "string") return;
      const key = event.key.toLowerCase();
      const historyKey = (event.ctrlKey || event.metaKey) && !event.altKey && (key === "z" || key === "y");
      if (historyKey && inEditor && !typingInInput && !event.isComposing) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!busy && !activeMutations.current && !event.repeat) void actions.current.changeHistory(key === "y" || event.shiftKey);
        return;
      }
      if (event.key === "Tab" && inEditor && !typingInInput && !event.isComposing
        && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!busy && !activeMutations.current) void adapter.current?.insertTabSpaces();
        return;
      }
      if (event.key !== "Delete") {
        if (!["Alt", "Control", "Meta", "Shift"].includes(event.key)) keyboardVariable.current = null;
        return;
      }
      const name = keyboardVariable.current;
      if (!name || busy || activeMutations.current || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (typingInInput) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      keyboardVariable.current = null;
      void actions.current.deleteField(name);
    };
    // Capture before SuperDoc handles Delete as a normal text edit.
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [ready, busy, fields, placed]);

  const renameField = (oldName: string, newName: string) => run("Đang đổi tên…", async () => {
    if (!FIELD_NAME.test(newName)) throw new Error("Tên biến chỉ gồm chữ không dấu, số và dấu gạch dưới.");
    if (names.has(newName)) throw new Error(`Đã có biến ${newName}.`);
    const f = fieldAt(fields, oldName);
    if (!f || f.type === "table") return;
    const variables = await adapter.current!.listVariables();
    for (const p of variables.filter((p) => placedPath(p) === oldName && (p.kind === "scalar" || p.kind === "option" || p.kind === "repeat"))) {
      const tag = p.kind === "repeat" ? `kltn:repeat:${newName}` : p.kind === "option" ? `kltn:${newName}:${p.option}` : `kltn:${newName}`;
      await adapter.current!.renameVariable(p.id, tag, p.alias ?? f.label);
    }
    const img = imageOf(oldName);
    if (img) await adapter.current!.setImageName(img.imageId, newName);
    setFields((prev) => changeFieldAt(prev, oldName, (x) => ({ ...x, name: newName })));
    setSelected(oldName.includes(".") ? `${oldName.split(".")[0]}.${newName}` : newName);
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

  const isFloating = (name: string) => placed.some((p) => placedPath(p) === name && p.kind === "scalar" && p.floating);

  /** Text variable → floating text box (dragged freely, wraps like a picture) or back into the line. */
  const setTextLayout = (name: string, wrap: V3TextWrap, widthPt?: number, at?: { offsetXPt: number; offsetYPt: number }) => run("Đang đổi bố cục…", async () => {
    const mine = placed.filter((p) => placedPath(p) === name && p.kind === "scalar");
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
    if (sweepMode === "repeat") return null;
    const img = target.closest<HTMLImageElement>(".superdoc-page img");
    const pictureKey = img ? /\[([A-Za-z_][A-Za-z0-9_]*)\]\s*$/.exec(img.alt ?? "")?.[1] : undefined;
    if (img && pictureKey && fields.some((f) => f.name === pictureKey && isPictureType(f.type))) return { kind: "picture", key: pictureKey, element: img };
    const el = target.closest<HTMLElement>('.superdoc-structured-content-inline[data-sdt-tag^="kltn:"]');
    if (!el || el.closest(".superdoc-textbox-shape") || !el.dataset.sdtId) return null;
    const parsed = parseTag(el.dataset.sdtTag);
    if (!parsed || (parsed.kind !== "scalar" && parsed.kind !== "option")) return null;
    const variable = placed.find((p) => p.id === el.dataset.sdtId);
    return { kind: "inline", id: el.dataset.sdtId, key: variable ? placedPath(variable) : parsed.key, element: el };
  };

  const pageScale = (el: Element) => {
    const page = el.closest<HTMLElement>(".superdoc-page");
    return page ? page.getBoundingClientRect().width / (page.offsetWidth || 1) || 1 : 1;
  };

  const handleDrop = (ev: DropEvent) => {
    const { source } = ev;
    if (ev.alt && source.key.includes(".")) {
      toast.info("Biến con cần nằm trong nhóm để lặp cùng văn bản.");
      return;
    }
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
    onClick: (source) => {
      selectField(source.key, false);
      if (source.kind === "inline") {
        void adapter.current?.selectVariable(source.id).catch((e) => toast.error(describeError(e)));
      }
    },
    onDrop: handleDrop,
  });

  /** Painted box of a variable (a variable just inserted is painted a moment later). */
  const paintedBox = async (id: string) => {
    for (let i = 0; i < 20; i++) {
      const badge = document.querySelector(`.superdoc-structured-content-inline[data-sdt-id="${CSS.escape(id)}"]`);
      if (badge) return badge.getBoundingClientRect();
      await new Promise((r) => window.setTimeout(r, 50));
    }
    return null;
  };

  /** Caret right after a painted variable (best effort: the selection is only cleared). */
  const caretAfterVariable = async (id: string) => {
    const box = await paintedBox(id);
    const point = box ? textPointAt(box.right + 1, box.top + box.height / 2) : null;
    if (point) await adapter.current!.setCaret(point).catch(() => undefined);
  };

  /** Signature/image frame where the text variable `atId` is painted; the text variables `removeIds` are deleted. */
  const pictureAtVariable = async (atId: string, removeIds: string[], key: string, type: "signature" | "image", floating = true) => {
    // tìm vị trí chữ theo toạ độ chỉ được trong vùng đang hiện: ô chữ ký thường ở cuối trang, ngoài màn hình lúc mở mẫu
    if (await paintedBox(atId))
      document.querySelector(`.superdoc-structured-content-inline[data-sdt-id="${CSS.escape(atId)}"]`)?.scrollIntoView({ block: "center" });
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    const box = await paintedBox(atId);
    const point = box ? textPointAt(box.left + 1, box.top + box.height / 2) : null;
    if (!point) throw new Error("Không xác định được vị trí của biến trên trang.");
    for (const id of removeIds) await adapter.current!.deleteVariable(id);
    await adapter.current!.setCaret(point);
    const widthPt = type === "signature" ? 150 : 120, heightPt = type === "signature" ? 60 : 120;
    const label = type === "signature" ? "Chữ ký" : "Hình ảnh";
    await adapter.current!.insertPictureVariable({ key, label: `${label} [${key}]`, widthPt, heightPt, floating, wrap: floating ? "Square" : "Inline" });
    return widthPt;
  };

  /** Text variable → signature/image frame at the same place (floating, dragged on the page). */
  const convertToPicture = (f: FieldSchema, type: "signature" | "image") => run("Đang tạo khung…", async () => {
    const mine = placed.filter((p) => placedPath(p) === f.name && p.kind === "scalar");
    if (!mine.length) throw new Error("Biến chưa được đặt trong văn bản.");
    if (mine.some((p) => p.floating)) throw new Error("Chuyển biến về \"Cùng dòng với chữ\" trước khi đổi sang chữ ký/ảnh.");
    const widthPt = await pictureAtVariable(mine[0].id, mine.map((p) => p.id), f.name, type);
    updateField(f.name, { type, smartType: undefined, userFieldKey: undefined, pattern: undefined, format: undefined, signature: { widthPt } });
    setSelected(f.name);
  }, `Đã đổi thành khung ${type === "signature" ? "chữ ký" : "ảnh"}: kéo khung trên trang để đặt vị trí`);

  // Mẫu dựng tự động (biểu mẫu đánh giá) để ô chữ ký là biến chữ: mở mẫu thì đổi thành khung chữ ký CÙNG DÒNG tại chỗ
  // (giữ căn giữa / đối xứng dưới chức danh), để kiểm tra "Ô ảnh không còn khung ảnh" không chặn lưu.
  const picturesRepaired = useRef(false);
  useEffect(() => {
    if (picturesRepaired.current || !adapter.current || !placed.length) return;
    const broken = fieldEntries(fields).map((e) => e.field).filter((f) => isPictureType(f.type) && !imageOf(f.name)
      && placed.some((p) => placedPath(p) === f.name && p.kind === "scalar" && !p.floating));
    picturesRepaired.current = true;
    if (!broken.length) return;
    void run("Đang đổi ô chữ ký thành khung ảnh…", async () => {
      for (const f of broken) {
        const mine = placed.filter((p) => placedPath(p) === f.name && p.kind === "scalar");
        await pictureAtVariable(mine[0].id, mine.map((p) => p.id), f.name, f.type as "signature" | "image", false);
      }
    }, `Đã đổi ${broken.length} ô chữ ký thành khung ảnh tại chỗ — kiểm tra rồi Lưu.`);
  }, [placed, fields, images]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeField = (name: string, patch: Partial<FieldSchema>) => {
    const f = fieldAt(fields, name);
    if (f && patch.type === "repeat") {
      const variable = placed.find((p) => placedPath(p) === name && p.kind === "scalar");
      if (!variable) return;
      void (async () => {
        await adapter.current!.selectVariable(variable.id);
        const selection = await adapter.current!.getSelection();
        await createRepeatGroup(selection?.target);
      })().catch((e) => toast.error(describeError(e)));
      return;
    }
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
        templateRow: t.templateRow ?? t.headerRows,
        templateRowCount: t.templateRowCount ?? 1,
        columns: t.columns.map((c) => ({ gridStart: c.gridStart, rowOffset: c.rowOffset ?? 0, key: c.key, label: existing?.columns?.find((x) => x.name === c.key)?.label ?? c.label })),
      };
    }
    setTableEdits(edits);
    if (!analysis.tables.some((t) => t.dataTable)) toast.info("Không có bảng nào có viền ngoài đầy đủ (bảng dữ liệu).");
  });

  const applyTables = (indexes: number[]) => run("Đang tạo biến cho bảng…", async () => {
    let blob = await adapter.current!.exportDocx();
    // Dragging a border in the editor can rewrite the table grid; old cell positions would then bind variables to other cells.
    const shape = (t?: V3TableAnalysis) => t && JSON.stringify([t.rowCount, t.gridColumns, (t.cells ?? []).map((c) => [c.row, c.gridStart, c.gridSpan, c.rowSpan])]);
    const now = (await v3TemplateApi.analyze(blob)).tables;
    if (indexes.some((i) => shape(now.find((t) => t.index === i)) !== shape(tables?.find((t) => t.index === i)))) {
      await scanTables();
      throw new Error("Bảng đã đổi cấu trúc (kéo cột/hàng) sau khi quét. Đã quét lại — kiểm tra các ô biến rồi bấm áp dụng lần nữa.");
    }
    const updates: FieldSchema[] = [];
    for (const index of indexes) {
      const t = tables?.find((x) => x.index === index);
      const edit = tableEdits[index];
      if (!t || !edit) continue;
      const error=tableEditError(t,edit); if(error)throw new Error(error);
      if (!FIELD_NAME.test(edit.key)) throw new Error(`Tên bảng không hợp lệ: ${edit.key}`);
      blob = await v3TemplateApi.applyTable(blob, index, edit.key, edit.columns, edit.templateRowCount ?? 1, edit.templateRow);
      updates.push(tableField(t, t.scanned ? t.tableKey : edit.key, edit.columns, fields.find((f) => f.name === t.tableKey)));
    }
    setFields((prev) => [...prev.filter((f) => !updates.some((u) => u.name === f.name)), ...updates]);
    await reloadWith(blob);
    setTables(null);
    // một bảng: mở luôn cấu hình của nó (đánh giá viên chức: chọn "Người điền nhập" hay "Hệ thống tự lấy" danh sách)
    if (updates.length === 1) { setSelected(updates[0].name); setCollapsed(false); }
  }, ees ? "Đã tạo biến cho bảng. Chọn lấy dữ liệu cho bảng ở cột bên phải." : "Đã tạo biến cho bảng. Tài liệu được tải lại.");

  const openScoreSheet = () => run("Đang phân tích bảng…", async () => {
    setScoreTables((await v3TemplateApi.analyze(await adapter.current!.exportDocx())).tables);
    setCollapsed(false);
  });

  const applyScoreSheet = (index: number, cells: CellSpec[], made: FieldSchema[]) => run("Đang tạo biến cho bảng chấm điểm…", async () => {
    const blob = await v3TemplateApi.applyCells(await adapter.current!.exportDocx(), index, cells);
    setFields((prev) => [...prev.filter((f) => !made.some((m) => m.name === f.name)), ...made]);
    await reloadWith(blob);
    setScoreTables(null);
  }, `Đã tạo biến cho bảng chấm điểm. Ô tổng tự cộng; điểm không vượt quá mức tối đa của từng dòng.`);

  // ---------------------------------------------------------------- check & save

  const check = async (): Promise<string[]> => {
    const issues: string[] = [];
    if (!fields.length) issues.push("Chưa có biến nào.");
    for (const name of unplaced) issues.push(`Biến [${name}] chưa có vị trí trong văn bản.`);
    for (const { field: f } of fieldEntries(fields)) {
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

  const signatureFields = useMemo(() => fieldEntries(fields).filter(({ field }) => field.type === "signature").map(({ field }) => field), [fields]);
  const eesEditor = useMemo<EesEditor | null>(() => ees && dataCatalog ? { catalog: dataCatalog, slot: ees.slot, signatureFields, applyEntry: applyEntryKey } : null,
    [ees, dataCatalog, signatureFields, fields]); // eslint-disable-line react-hooks/exhaustive-deps -- applyEntryKey reads `fields`
  const occurrences = (name: string) => placed.filter((p) => placedPath(p) === name && (p.kind === "scalar" || p.kind === "option"));

  return (
    <SourceRoundContext.Provider value={roundId}><EesEditorContext.Provider value={eesEditor}><div style={{ "--panel-w": `${panelWidth}px` } as React.CSSProperties} className={`kltn-v3-editor grid h-[calc(100vh-170px)] min-h-[640px] grid-cols-1 gap-3 ${collapsed ? "lg:grid-cols-[1fr_48px]" : "lg:grid-cols-[1fr_var(--panel-w)]"}`}>
      <style>{EDITOR_CSS + css}</style>
      <section className="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-3 py-2" data-editor-actions>
          <div role="radiogroup" aria-label="Chế độ quét" className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs" data-sweep-mode={sweepMode}>
            <span className="px-1.5 text-slate-500" title="Bôi đen không giữ Shift là sửa chữ bình thường">Shift + quét chữ:</span>
            {([["variable", "Tạo biến", MousePointerClick], ["choice", "Ô lựa chọn ☐", SquareCheck], ["repeat", "Nhóm lặp lại", Layers]] as const).map(([mode, text, Icon]) => (
              <button key={mode} type="button" role="radio" aria-checked={sweepMode === mode} onMouseDown={(e) => e.preventDefault()}
                onClick={() => { setSweepMode(mode); if (mode === "choice") setChoiceGroup(""); }}
                className={`flex items-center gap-1 rounded-md px-2 py-1 ${sweepMode === mode ? "bg-white font-semibold text-[#21409A] shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                <Icon className="size-3.5" />{text}
              </button>
            ))}
          </div>
          <span aria-hidden className="hidden h-6 w-px bg-slate-200 sm:block" />
          <div className="flex flex-wrap justify-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" disabled={!ready || !!busy} onMouseDown={(e) => e.preventDefault()}><Plus className="size-4" />Chèn<ChevronDown className="size-3.5 opacity-60" /></Button>
              </DropdownMenuTrigger>
              {/* focus stays out of the menu on close: the picture goes in at the caret */}
              <DropdownMenuContent align="start" onCloseAutoFocus={(e) => e.preventDefault()}>
                <DropdownMenuItem onSelect={() => insertPicture("signature")}><PenLine className="size-4 text-emerald-600" />Ô chữ ký</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => insertPicture("image")}><ImageIcon className="size-4 text-teal-600" />Ô ảnh</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" disabled={!ready || !!busy}><ScanSearch className="size-4" />Quét tự động<ChevronDown className="size-3.5 opacity-60" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onSelect={scanTables}><Table2 className="size-4 text-cyan-700" />Quét bảng</DropdownMenuItem>
                <DropdownMenuItem onSelect={scanDates} data-scan-dates><CalendarDays className="size-4 text-[#21409A]" />Ngày tháng</DropdownMenuItem>
                <DropdownMenuItem onSelect={openScoreSheet}><Calculator className="size-4 text-indigo-700" />Bảng chấm điểm</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {eesEditor && (
              <Button size="sm" variant={showFlow ? "default" : "outline"} aria-pressed={showFlow} disabled={!ready}
                onClick={() => { setShowFlow((v) => !v); setCollapsed(false); }}>
                <PenLine className="size-4 text-emerald-600" />Luồng ký{signatureFields.length ? ` (${signatureFields.filter((f) => f.signer).length}/${signatureFields.length})` : ""}
              </Button>
            )}
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={() => void check().then((r) => { setReport(r); setCollapsed(false); })}><ListChecks className="size-4" />Kiểm tra</Button>
            <Button size="sm" className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={!ready || !!busy || saving} onClick={save} data-save-template>
              <CheckCircle2 className="size-4" />{saving ? "Đang lưu…" : "Lưu mẫu"}
            </Button>
          </div>
        </div>
        {ees && catalogQuery.isError && (
          <div role="alert" className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            Không tải được danh mục “Dữ liệu thông minh” — cột phải đang ở chế độ cấu hình cơ bản.
            <button type="button" className="font-semibold underline" onClick={() => void catalogQuery.refetch()}>Thử lại</button>
          </div>
        )}
        {(!ready || opening) && (
          <div role="status" aria-live="polite" data-editor-loading className="absolute inset-x-0 top-12 z-20 flex justify-center">
            <span className="mt-16 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow">
              <span className="size-4 animate-spin rounded-full border-2 border-[#21409A] border-t-transparent" />Đang mở file Word…
            </span>
          </div>
        )}
        {busy && <div role="status" className="absolute right-3 top-14 z-20 rounded bg-slate-900/80 px-3 py-1 text-xs text-white">{busy}</div>}
        <div ref={docArea} tabIndex={-1} className="min-h-0 flex-1 overflow-auto" onPointerUp={onDocumentPointerUp} onPointerDownCapture={(e) => { pendingSweep.current?.(); pressAt.current = { x: e.clientX, y: e.clientY }; }}>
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

      <PanelFrame count={fields.length} collapsed={collapsed} onCollapse={() => setCollapsed((c) => !c)} width={panelWidth} onWidth={resizePanel}>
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
          <ChoiceSweepCard groups={fieldEntries(fields).filter(({ field }) => isChoiceType(field.type)).map(({ path, field }) => ({ ...field, name: path }))} value={choiceGroup} onChange={setChoiceGroup} onClose={() => setSweepMode("variable")} />
        )}

        {dates && (
          <DateScanCard key={dates.candidates.map((c) => c.id).join()} candidates={dates.candidates} busy={!!busy} onCreate={createDates} onClose={() => setDates(null)} />
        )}

        {tables && (
          <TablePanel tables={tables} edits={tableEdits} busy={!!busy} onEdit={setTableEdits} onApply={applyTables} onClose={() => setTables(null)} />
        )}

        {selectedGroup && (
          <RepeatGroupEditor key={selectedGroup.name} group={selectedGroup} busy={!!busy} sections={sections}
            onChange={(patch) => updateField(selectedGroup.name, patch)}
            onEditChild={(name) => selectField(`${selectedGroup.name}.${name}`)}
            onDeleteChild={(name) => deleteField(`${selectedGroup.name}.${name}`)}
            onDelete={() => deleteField(selectedGroup.name)} onClose={() => setSelected(null)} />
        )}
        {selectedField && selectedField.type !== "repeat" && (
          <FieldEditor
            key={selectedField.name}
            field={selectedField}
            path={selected!}
            inRepeat={selected?.includes(".")}
            sections={sections}
            image={imageOf(selectedField.name)}
            occurrences={occurrences(selected!)}
            textWrap={isFloating(selectedField.name) ? textWraps[selectedField.name] ?? "Square" : "Inline"}
            onTextLayout={(wrap, widthPt) => setTextLayout(selectedField.name, wrap, widthPt)}
            busy={!!busy}
            onChange={(patch) => changeField(selected!, patch)}
            onRename={(n) => renameField(selected!, n)}
            onDelete={() => deleteField(selected!)}
            onDuplicate={() => duplicateField(selected!)}
            onReveal={(id) => adapter.current?.revealVariable(id)}
            onClose={() => setSelected(null)}
            onWrap={(imageId, wrap) => run("Đang đổi bố cục…", () => adapter.current!.setImageWrap(imageId, wrap))}
            onResize={(imageId, wPt, hPt) => run("Đang đổi kích thước…", async () => {
              await adapter.current!.setImageSize(imageId, Math.round(wPt * PX_PER_PT), Math.round(hPt * PX_PER_PT));
              updateField(selectedField.name, { signature: { ...selectedField.signature, widthPt: wPt } });
            })}
          />
        )}

        {scoreTables && (
          <ScoreSheetPanel tables={scoreTables} busy={!!busy} used={names} onClose={() => setScoreTables(null)} onApply={applyScoreSheet}
            maxStep={Math.max(0, ...signatureFields.map((f) => f.signer?.step ?? 0))} />
        )}
        {showFlow && eesEditor && (
          <SignFlowCard fields={signatureFields} onSelect={(n) => selectField(n)} onClose={() => setShowFlow(false)}
            onStep={(name, step) => { const f = fieldAt(fields, name); if (f?.signer) updateField(name, { signer: { ...f.signer, step } }); }} />
        )}
        <FieldList fields={fields} placed={placed} selected={selected} onSelect={(n) => selectField(n)} onDelete={deleteField} />
      </PanelFrame>
    </div></EesEditorContext.Provider></SourceRoundContext.Provider>
  );
}
