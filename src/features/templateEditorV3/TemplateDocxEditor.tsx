import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SuperDocEditor } from "@superdoc-dev/react";
import "@superdoc-dev/react/style.css";
import type { SuperDoc } from "superdoc";
import { toast } from "sonner";
import {
  CheckCircle2, Crosshair, ImageIcon, ListChecks, Move, PenLine, Table2, Trash2, Variable, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FieldSchema, MarkerFieldType, V3TextWrap, V3WrapType } from "@/services/formTemplate.types";
import { FIELD_NAME, uniqueName, variableKey } from "@/lib/docx-scan/markers";
import type { DocxEditorAdapter, InsertMode, PlacedImage, PlacedVariable } from "./adapter";
import { SuperDocAdapter } from "./superDocAdapter";
import { v3TemplateApi, type V3TableAnalysis } from "./api";
import {
  badgeCss, cleanLabel, COLUMN_TYPES, isChoiceType, isPictureType, reconcile, suggestField, tableField, TEXT_TYPES, TYPE_LABELS,
} from "./fields";

export interface TemplateDocxEditorProps {
  file: File;
  initialFields?: FieldSchema[];
  saving?: boolean;
  onSave: (fields: FieldSchema[], compiled: Blob) => Promise<void>;
  onDirty?: () => void;
}

interface Sweep { text: string; x: number; y: number; draft: FieldSchema; mode: InsertMode; choiceTarget: string }
type Moving = { kind: "variable"; id: string; name: string } | { kind: "image"; imageId: string; name: string };

const WRAP_OPTIONS: { value: V3WrapType; label: string }[] = [
  { value: "Inline", label: "Cùng dòng với chữ" },
  { value: "Square", label: "Bao quanh (vuông)" },
  { value: "Tight", label: "Bao sát" },
  { value: "TopAndBottom", label: "Trên và dưới" },
  { value: "None", label: "Trước/sau chữ (không bao)" },
];
const TEXT_WRAP_OPTIONS: { value: V3TextWrap; label: string }[] = [
  { value: "Inline", label: "Cùng dòng với chữ" },
  { value: "Square", label: "Ô nổi – bao quanh (vuông)" },
  { value: "TopAndBottom", label: "Ô nổi – trên và dưới" },
  { value: "None", label: "Ô nổi – trước chữ" },
  { value: "Behind", label: "Ô nổi – sau chữ" },
];
const PX_PER_PT = 96 / 72;

export function TemplateDocxEditor({ file, initialFields, saving, onSave, onDirty }: TemplateDocxEditorProps) {
  const [docFile, setDocFile] = useState(file);
  const [docKey, setDocKey] = useState(0);
  const adapter = useRef<DocxEditorAdapter | null>(null);
  const [ready, setReady] = useState(false);
  const [placed, setPlaced] = useState<PlacedVariable[]>([]);
  const [images, setImages] = useState<PlacedImage[]>([]);
  const [fields, setFields] = useState<FieldSchema[]>(initialFields ?? []);
  const [selected, setSelected] = useState<string | null>(null);
  const [sweep, setSweep] = useState<Sweep | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);
  const [tables, setTables] = useState<V3TableAnalysis[] | null>(null);
  const [tableEdits, setTableEdits] = useState<Record<number, { key: string; columns: { gridStart: number; key: string; label: string }[] }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<string[] | null>(null);
  /** last layout chosen per floating text variable (the text box itself lives in the DOCX) */
  const [textWraps, setTextWraps] = useState<Record<string, V3TextWrap>>({});
  const refreshTimer = useRef<number | undefined>(undefined);

  const refresh = useCallback(async () => {
    const a = adapter.current;
    if (!a) return;
    try {
      const [vars, imgs] = await Promise.all([a.listVariables(), a.listImages()]);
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

  const unplaced = useMemo(() => reconcile(fields, placed).unplaced, [fields, placed]);
  const names = useMemo(() => new Set(fields.map((f) => f.name)), [fields]);
  const selectedField = fields.find((f) => f.name === selected) ?? null;
  const css = useMemo(() => badgeCss(fields, selected), [fields, selected]);

  const run = async (label: string, action: () => Promise<void>, success?: string) => {
    if (!adapter.current) return;
    setBusy(label);
    try {
      await action();
      onDirty?.();
      if (success) toast.success(success);
      await refresh();
    } catch (e) {
      console.warn(label, e);
      toast.error(e instanceof Error ? e.message : String(e));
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

  const onDocumentMouseUp = (e: React.MouseEvent) => {
    const a = adapter.current;
    if (!a || (e.target as HTMLElement).closest(".kltn-v3-popover")) return;
    const { clientX, clientY } = e;
    window.setTimeout(async () => {
      const sel = await a.getSelection().catch(() => null);
      if (!sel || sel.empty || moving || sel.text.length > 300) {
        if (!moving) setSweep(null);
        return;
      }
      const draft = suggestField(sel.text, names);
      const firstChoice = fields.find((f) => isChoiceType(f.type))?.name ?? "";
      setSweep({ text: sel.text, x: clientX, y: clientY, draft, mode: "after", choiceTarget: firstChoice });
    }, 30);
  };

  const createFromSweep = () => run("Đang tạo biến…", async () => {
    if (!sweep) return;
    const f = sweep.draft;
    if (!FIELD_NAME.test(f.name)) throw new Error("Tên biến chỉ gồm chữ không dấu, số và dấu gạch dưới.");
    if (names.has(f.name)) throw new Error(`Biến ${f.name} đã tồn tại. Dùng nút "Đặt thêm vị trí" nếu muốn lặp lại biến.`);
    await adapter.current!.insertVariable({ key: f.name, label: f.label, mode: sweep.mode, controlType: f.type === "date" ? "date" : "text" });
    upsertField(f);
    setSelected(f.name);
    setSweep(null);
  }, `Đã tạo biến [${sweep?.draft.name}]`);

  const addAgain = (name: string) => run("Đang đặt biến…", async () => {
    const f = fields.find((x) => x.name === name);
    if (!f) return;
    await adapter.current!.insertVariable({ key: f.name, label: f.label, mode: "caret", controlType: f.type === "date" ? "date" : "text" });
  }, `Đã đặt thêm [${name}] tại con trỏ`);

  const createChoiceGroup = () => run("Đang tạo nhóm lựa chọn…", async () => {
    if (!sweep) return;
    const optionLabel = cleanLabel(sweep.text) || sweep.text;
    const name = uniqueName(variableKey(`lua chon ${optionLabel}`), new Set(names));
    const optionKey = variableKey(optionLabel);
    await adapter.current!.insertOption({ key: name, label: "Lựa chọn", optionKey, optionLabel });
    upsertField({ name, label: "Lựa chọn", type: "radio", options: [optionLabel], optionKeys: [optionKey], confidence: 1 });
    setSelected(name);
    setSweep(null);
  }, "Đã tạo nhóm lựa chọn. Quét tiếp các lựa chọn còn lại và thêm vào nhóm này.");

  const addChoiceOption = () => run("Đang thêm lựa chọn…", async () => {
    if (!sweep || !sweep.choiceTarget) return;
    const field = fields.find((f) => f.name === sweep.choiceTarget);
    if (!field) return;
    const optionLabel = cleanLabel(sweep.text) || sweep.text;
    const optionKey = uniqueName(variableKey(optionLabel), new Set(field.optionKeys ?? []));
    await adapter.current!.insertOption({ key: field.name, label: field.label, optionKey, optionLabel });
    setFields((prev) => prev.map((x) => (x.name !== field.name || (x.optionKeys ?? []).includes(optionKey) ? x
      : { ...x, options: [...(x.options ?? []), optionLabel], optionKeys: [...(x.optionKeys ?? []), optionKey] })));
    setSweep(null);
  }, "Đã thêm lựa chọn");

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
    const own = placed.filter((p) => (f?.type === "table" ? p.tableKey === name : p.key === name && p.kind !== "column"));
    for (const p of own.filter((p) => p.kind !== "column")) await adapter.current!.deleteVariable(p.id);
    setFields((prev) => prev.filter((x) => x.name !== name));
    if (selected === name) setSelected(null);
  }, `Đã xoá biến [${name}]`);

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
  const reloadWith = (blob: Blob) => {
    setDocFile(new File([blob], docFile.name, { type: blob.type }));
    setReady(false);
    setDocKey((k) => k + 1);
  };

  const isFloating = (name: string) => placed.some((p) => p.key === name && p.kind === "scalar" && p.floating);

  /** Text variable → floating text box (dragged freely, wraps like a picture) or back into the line. */
  const setTextLayout = (name: string, wrap: V3TextWrap, widthPt?: number) => run("Đang đổi bố cục…", async () => {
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
      offsetXPt: geometry?.offsetXPt, offsetYPt: geometry?.offsetYPt,
    });
    setTextWraps((prev) => ({ ...prev, [name]: wrap }));
    reloadWith(blob);
  }, wrap === "Inline" ? "Biến đã về cùng dòng với chữ" : "Biến đã thành ô nổi: kéo khung trên trang để đặt vị trí tự do");

  const startMove = (name: string) => {
    const f = fields.find((x) => x.name === name);
    if (!f) return;
    if (!isPictureType(f.type) && isFloating(name)) return toast.info("Biến đang là ô nổi: kéo khung trực tiếp trên trang để di chuyển.");
    if (isPictureType(f.type)) {
      const img = imageOf(name);
      if (!img) return toast.error("Không tìm thấy khung ảnh của biến này.");
      setMoving({ kind: "image", imageId: img.imageId, name });
    } else {
      const p = placed.find((x) => x.key === name && x.kind === "scalar");
      if (!p) return toast.error("Biến chưa được đặt trong văn bản.");
      setMoving({ kind: "variable", id: p.id, name });
    }
    setSweep(null);
  };

  const dropHere = () => run("Đang di chuyển…", async () => {
    if (!moving) return;
    if (moving.kind === "variable") await adapter.current!.moveVariableToCaret(moving.id);
    else await adapter.current!.moveImageToCaret(moving.imageId);
    setMoving(null);
  }, "Đã di chuyển biến");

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
    reloadWith(blob);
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
    } catch {
      issues.push("Không kiểm tra được cấu trúc bảng (máy chủ không phản hồi).");
    }
    return issues;
  };

  const save = () => run("Đang lưu…", async () => {
    const issues = await check();
    const blocking = issues.filter((i) => !i.includes("bỏ qua nếu"));
    if (blocking.length) {
      setReport(issues);
      throw new Error("Chưa thể lưu. Xem danh sách cần xử lý ở cột bên phải.");
    }
    await onSave(fields.map((f) => (f.type === "select" ? f : { ...f, options: isChoiceType(f.type) ? f.options : undefined, optionKeys: isChoiceType(f.type) ? f.optionKeys : undefined })), await adapter.current!.exportDocx());
  });

  // ---------------------------------------------------------------- render

  const grouped = {
    text: fields.filter((f) => !isPictureType(f.type) && !isChoiceType(f.type) && f.type !== "table"),
    choice: fields.filter((f) => isChoiceType(f.type)),
    picture: fields.filter((f) => isPictureType(f.type)),
    table: fields.filter((f) => f.type === "table"),
  };

  return (
    <div className="kltn-v3-editor grid h-[calc(100vh-170px)] min-h-[640px] grid-cols-1 gap-3 lg:grid-cols-[1fr_380px]">
      <style>{css}</style>
      <section className="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
          <span className="text-xs text-slate-500">Quét chuột lên chữ để tạo biến.</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onMouseDown={(e) => e.preventDefault()} onClick={() => insertPicture("signature")}><PenLine className="size-4 text-emerald-600" />Ô chữ ký</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onMouseDown={(e) => e.preventDefault()} onClick={() => insertPicture("image")}><ImageIcon className="size-4 text-teal-600" />Ô ảnh</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={scanTables}><Table2 className="size-4 text-cyan-700" />Quét bảng</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={() => void check().then(setReport)}><ListChecks className="size-4" />Kiểm tra</Button>
            <Button size="sm" className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={!ready || !!busy || saving} onClick={save} data-save-template>
              <CheckCircle2 className="size-4" />{saving ? "Đang lưu…" : "Lưu mẫu"}
            </Button>
          </div>
        </div>
        {moving && (
          <div role="status" className="flex flex-wrap items-center gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <Move className="size-4" />Đang di chuyển <b>[{moving.name}]</b>: bấm vào vị trí mới trong văn bản (cùng dòng hoặc dòng khác), rồi bấm
            <Button size="sm" onMouseDown={(e) => e.preventDefault()} onClick={dropHere} disabled={!!busy}>Đặt tại đây</Button>
            <Button size="sm" variant="ghost" onClick={() => setMoving(null)}>Huỷ</Button>
          </div>
        )}
        {busy && <div role="status" className="absolute right-3 top-14 z-20 rounded bg-slate-900/80 px-3 py-1 text-xs text-white">{busy}</div>}
        <div className="min-h-0 flex-1 overflow-auto" onMouseUp={onDocumentMouseUp}>
          <SuperDocEditor
            key={docKey}
            document={docFile}
            documentMode="editing"
            onReady={({ superdoc }) => {
              adapter.current = new SuperDocAdapter(superdoc as unknown as SuperDoc);
              setReady(true);
              void refresh();
            }}
            onEditorUpdate={() => { scheduleRefresh(); onDirty?.(); }}
            onException={(e) => console.warn("SuperDoc", e)}
          />
        </div>
        {sweep && !moving && (
          <SweepPopover sweep={sweep} fields={fields} busy={!!busy} onChange={setSweep} onClose={() => setSweep(null)}
            onCreate={createFromSweep} onCreateChoice={createChoiceGroup} onAddChoice={addChoiceOption} />
        )}
      </section>

      <aside className="flex min-h-0 flex-col gap-3 overflow-auto">
        {report && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
            <div className="mb-1 flex items-center justify-between font-semibold text-amber-900">Kết quả kiểm tra<button onClick={() => setReport(null)}><X className="size-4" /></button></div>
            {report.length ? <ul className="list-disc space-y-1 pl-5 text-amber-900">{report.map((r) => <li key={r}>{r}</li>)}</ul> : <p className="text-emerald-700">Không phát hiện vấn đề. Có thể lưu.</p>}
          </div>
        )}

        {tables && (
          <TablePanel tables={tables} edits={tableEdits} busy={!!busy} onEdit={setTableEdits} onApply={applyTables} onClose={() => setTables(null)} />
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"><Variable className="size-4 text-[#21409A]" />Biến ({fields.length})</h3>
          {!fields.length && <p className="text-xs text-slate-500">Quét chuột lên một đoạn chữ như "Họ và tên" để tạo biến đầu tiên.</p>}
          {(["text", "choice", "picture", "table"] as const).map((group) => grouped[group].length > 0 && (
            <div key={group} className="mb-2">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {{ text: "Văn bản", choice: "Lựa chọn", picture: "Chữ ký / Ảnh", table: "Bảng" }[group]}
              </p>
              <ul className="space-y-1">
                {grouped[group].map((f) => {
                  const count = placed.filter((p) => (f.type === "table" ? p.kind === "table" && p.tableKey === f.name : p.key === f.name && p.kind !== "column")).length;
                  return (
                    <li key={f.name}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(f.name);
                          const first = placed.find((p) => (f.type === "table" ? p.tableKey === f.name : p.key === f.name));
                          if (first) adapter.current?.revealVariable(first.id);
                        }}
                        className={`flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs ${selected === f.name ? "border-amber-400 bg-amber-50" : "border-slate-200 hover:bg-slate-50"}`}
                      >
                        <code className={`rounded px-1 font-semibold ${isPictureType(f.type) ? "bg-emerald-100 text-emerald-800" : isChoiceType(f.type) ? "bg-violet-100 text-violet-800" : f.type === "table" ? "bg-cyan-100 text-cyan-800" : "bg-blue-100 text-blue-800"}`}>[{f.name}]</code>
                        <span className="truncate text-slate-600">{f.label}</span>
                        <span className="ml-auto shrink-0 text-[10px] text-slate-400">{TYPE_LABELS[f.type]}</span>
                        {count === 0 && <span className="shrink-0 rounded bg-rose-100 px-1 text-[10px] text-rose-700">chưa đặt</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {selectedField && (
          <FieldInspector
            key={selectedField.name}
            field={selectedField}
            image={imageOf(selectedField.name)}
            textWrap={isFloating(selectedField.name) ? textWraps[selectedField.name] ?? "Square" : "Inline"}
            onTextLayout={(wrap, widthPt) => setTextLayout(selectedField.name, wrap, widthPt)}
            busy={!!busy}
            onChange={(patch) => updateField(selectedField.name, patch)}
            onRename={(n) => renameField(selectedField.name, n)}
            onDelete={() => deleteField(selectedField.name)}
            onMove={() => startMove(selectedField.name)}
            onPlaceAgain={() => addAgain(selectedField.name)}
            onWrap={(imageId, wrap) => run("Đang đổi bố cục…", () => adapter.current!.setImageWrap(imageId, wrap))}
            onResize={(imageId, wPt, hPt) => run("Đang đổi kích thước…", async () => {
              await adapter.current!.setImageSize(imageId, Math.round(wPt * PX_PER_PT), Math.round(hPt * PX_PER_PT));
              updateField(selectedField.name, { signature: { ...selectedField.signature, widthPt: wPt } });
            })}
          />
        )}
      </aside>
    </div>
  );
}

// ==================================================================== sweep popover

function SweepPopover({ sweep, fields, busy, onChange, onClose, onCreate, onCreateChoice, onAddChoice }: {
  sweep: Sweep; fields: FieldSchema[]; busy: boolean;
  onChange: (s: Sweep) => void; onClose: () => void; onCreate: () => void; onCreateChoice: () => void; onAddChoice: () => void;
}) {
  const choices = fields.filter((f) => isChoiceType(f.type));
  const set = (patch: Partial<FieldSchema>) => onChange({ ...sweep, draft: { ...sweep.draft, ...patch } });
  const left = Math.min(sweep.x + 8, window.innerWidth - 340);
  const top = Math.min(sweep.y + 12, window.innerHeight - 380);
  return (
    <div className="kltn-v3-popover fixed z-50 w-[320px] rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl" style={{ left, top }}>
      <div className="mb-2 flex items-center justify-between">
        <span className="truncate font-semibold text-slate-800">“{sweep.text.slice(0, 40)}”</span>
        <button type="button" onClick={onClose} aria-label="Đóng"><X className="size-4 text-slate-400" /></button>
      </div>
      <label className="mb-2 block text-xs text-slate-600">Nhãn hiển thị trên form
        <input className="mt-1 w-full rounded border border-slate-300 p-1.5" value={sweep.draft.label} onChange={(e) => set({ label: e.target.value })} />
      </label>
      <label className="mb-2 block text-xs text-slate-600">Tên biến
        <input className="mt-1 w-full rounded border border-slate-300 p-1.5 font-mono text-blue-800" value={sweep.draft.name} onChange={(e) => set({ name: e.target.value.trim() })} />
      </label>
      <label className="mb-2 block text-xs text-slate-600">Kiểu dữ liệu
        <select className="mt-1 w-full rounded border border-slate-300 p-1.5" value={sweep.draft.type} onChange={(e) => set({ type: e.target.value as MarkerFieldType })}>
          {TEXT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
        </select>
      </label>
      <div className="mb-3 flex gap-3 text-xs text-slate-700">
        <label className="flex items-center gap-1"><input type="radio" checked={sweep.mode === "after"} onChange={() => onChange({ ...sweep, mode: "after" })} />Đặt sau nhãn</label>
        <label className="flex items-center gap-1"><input type="radio" checked={sweep.mode === "replace"} onChange={() => onChange({ ...sweep, mode: "replace" })} />Thay chỗ đã chọn</label>
      </div>
      <Button size="sm" className="w-full bg-[#21409A] text-white" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={onCreate}>
        Tạo biến [{sweep.draft.name}]
      </Button>
      <div className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-600">
        <p className="mb-1 font-medium">Hoặc dùng chữ đã chọn làm một lựa chọn (☐):</p>
        {choices.length > 0 && (
          <div className="mb-1 flex gap-1">
            <select className="flex-1 rounded border border-slate-300 p-1" value={sweep.choiceTarget} onChange={(e) => onChange({ ...sweep, choiceTarget: e.target.value })}>
              {choices.map((c) => <option key={c.name} value={c.name}>{c.label} [{c.name}]</option>)}
            </select>
            <Button size="sm" variant="outline" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={onAddChoice}>Thêm vào nhóm</Button>
          </div>
        )}
        <Button size="sm" variant="outline" className="w-full" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={onCreateChoice}>Tạo nhóm lựa chọn mới</Button>
      </div>
    </div>
  );
}

// ==================================================================== field inspector

function FieldInspector({ field, image, textWrap, busy, onChange, onRename, onDelete, onMove, onPlaceAgain, onWrap, onResize, onTextLayout }: {
  field: FieldSchema; image?: PlacedImage; textWrap: V3TextWrap; busy: boolean;
  onTextLayout: (wrap: V3TextWrap, widthPt?: number) => void;
  onChange: (patch: Partial<FieldSchema>) => void; onRename: (name: string) => void; onDelete: () => void; onMove: () => void;
  onPlaceAgain: () => void; onWrap: (imageId: string, wrap: V3WrapType) => void; onResize: (imageId: string, widthPt: number, heightPt: number) => void;
}) {
  const [name, setName] = useState(field.name);
  const [size, setSize] = useState({ w: Math.round((image?.widthPx ?? 200) / PX_PER_PT), h: Math.round((image?.heightPx ?? 80) / PX_PER_PT) });
  const picture = isPictureType(field.type);
  const [boxWidth, setBoxWidth] = useState(120);
  const textLike = !picture && !isChoiceType(field.type) && field.type !== "table";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <h3 className="mb-2 font-semibold text-slate-800">Cấu hình biến</h3>
      <label className="mb-2 block text-xs text-slate-600">Nhãn trên form
        <input className="mt-1 w-full rounded border border-slate-300 p-1.5" value={field.label} onChange={(e) => onChange({ label: e.target.value })} />
      </label>
      {field.type !== "table" && (
        <label className="mb-2 block text-xs text-slate-600">Tên biến
          <div className="mt-1 flex gap-1">
            <input className="flex-1 rounded border border-slate-300 p-1.5 font-mono" value={name} onChange={(e) => setName(e.target.value.trim())} />
            <Button size="sm" variant="outline" disabled={busy || name === field.name} onClick={() => onRename(name)}>Đổi</Button>
          </div>
        </label>
      )}
      {!picture && !isChoiceType(field.type) && field.type !== "table" && (
        <label className="mb-2 block text-xs text-slate-600">Kiểu dữ liệu
          <select className="mt-1 w-full rounded border border-slate-300 p-1.5" value={field.type} onChange={(e) => onChange({ type: e.target.value as MarkerFieldType })}>
            {TEXT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
          </select>
        </label>
      )}
      {isChoiceType(field.type) && (
        <label className="mb-2 block text-xs text-slate-600">Cách chọn
          <select className="mt-1 w-full rounded border border-slate-300 p-1.5" value={field.type} onChange={(e) => onChange({ type: e.target.value as MarkerFieldType })}>
            <option value="radio">Chỉ chọn một</option>
            <option value="checkbox">Chọn nhiều</option>
          </select>
          <span className="mt-1 block text-slate-500">Lựa chọn: {(field.options ?? []).join(", ") || "—"}</span>
        </label>
      )}
      {field.type === "select" && (
        <label className="mb-2 block text-xs text-slate-600">Các lựa chọn (mỗi dòng một mục)
          <textarea className="mt-1 h-20 w-full rounded border border-slate-300 p-1.5" value={(field.options ?? []).join("\n")}
            onChange={(e) => { const options = e.target.value.split("\n").map((s) => s.trim()).filter(Boolean); onChange({ options, optionKeys: undefined }); }} />
        </label>
      )}
      {field.type === "table" && (
        <div className="mb-2 space-y-1 text-xs">
          <p className="text-slate-600">Cột của bảng:</p>
          {(field.columns ?? []).map((c, i) => (
            <div key={c.name} className="flex items-center gap-1">
              <code className="w-28 truncate rounded bg-cyan-50 px-1 text-cyan-800">{c.name}</code>
              <input className="flex-1 rounded border border-slate-300 p-1" value={c.label}
                onChange={(e) => onChange({ columns: field.columns!.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
              <select className="rounded border border-slate-300 p-1" value={c.type}
                onChange={(e) => onChange({ columns: field.columns!.map((x, j) => (j === i ? { ...x, type: e.target.value as MarkerFieldType } : x)) })}>
                {COLUMN_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}
      {picture && image && (
        <div className="mb-2 space-y-2 text-xs text-slate-600">
          <label className="block">Bố cục với chữ
            <select className="mt-1 w-full rounded border border-slate-300 p-1.5" value={image.placement === "inline" ? "Inline" : image.wrap ?? "Square"}
              onChange={(e) => onWrap(image.imageId, e.target.value as V3WrapType)} disabled={busy}>
              {WRAP_OPTIONS.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
            </select>
          </label>
          <div className="flex items-end gap-1">
            <label className="flex-1">Rộng (pt)<input type="number" min={20} max={500} className="mt-1 w-full rounded border border-slate-300 p-1" value={size.w} onChange={(e) => setSize({ ...size, w: Number(e.target.value) })} /></label>
            <label className="flex-1">Cao (pt)<input type="number" min={10} max={500} className="mt-1 w-full rounded border border-slate-300 p-1" value={size.h} onChange={(e) => setSize({ ...size, h: Number(e.target.value) })} /></label>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onResize(image.imageId, size.w, size.h)}>Áp dụng</Button>
          </div>
          <p className="text-slate-500">Có thể kéo các góc khung trực tiếp trên trang để đổi kích thước. Ảnh người dùng tải lên sẽ được co vừa khung.</p>
        </div>
      )}
      {textLike && (
        <div className="mb-2 space-y-2 text-xs text-slate-600">
          <label className="block">Bố cục với chữ
            <select className="mt-1 w-full rounded border border-slate-300 p-1.5" value={textWrap} disabled={busy}
              onChange={(e) => onTextLayout(e.target.value as V3TextWrap)} data-text-wrap>
              {TEXT_WRAP_OPTIONS.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
            </select>
          </label>
          {textWrap !== "Inline" && (
            <>
              <div className="flex items-end gap-1">
                <label className="flex-1">Rộng ô (pt)<input type="number" min={20} max={500} className="mt-1 w-full rounded border border-slate-300 p-1" value={boxWidth} onChange={(e) => setBoxWidth(Number(e.target.value))} /></label>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => onTextLayout(textWrap, boxWidth)}>Áp dụng</Button>
              </div>
              <p className="text-slate-500">Kéo khung trên trang để đặt biến ở vị trí bất kỳ. Ô tự cao thêm khi nội dung điền vào dài.</p>
            </>
          )}
        </div>
      )}
      {field.type !== "table" && (
        <label className="mb-2 flex items-center gap-2 text-xs text-slate-700">
          <input type="checkbox" checked={!!field.required} onChange={(e) => onChange({ required: e.target.checked })} />Bắt buộc nhập
        </label>
      )}
      {["text", "textarea", "tel", "email", "idNumber"].includes(field.type) && (
        <label className="mb-2 block text-xs text-slate-600">Mẫu kiểm tra (regex, tuỳ chọn)
          <input className="mt-1 w-full rounded border border-slate-300 p-1.5 font-mono" value={field.pattern ?? ""} onChange={(e) => onChange({ pattern: e.target.value || undefined })} />
        </label>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {field.type !== "table" && <Button size="sm" variant="outline" disabled={busy} onClick={onMove}><Move className="size-4" />Di chuyển</Button>}
        {!picture && !isChoiceType(field.type) && field.type !== "table" && (
          <Button size="sm" variant="outline" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={onPlaceAgain}><Crosshair className="size-4" />Đặt thêm vị trí</Button>
        )}
        <Button size="sm" variant="outline" className="text-rose-700" disabled={busy} onClick={onDelete}><Trash2 className="size-4" />Xoá</Button>
      </div>
    </div>
  );
}

// ==================================================================== tables

function TablePanel({ tables, edits, busy, onEdit, onApply, onClose }: {
  tables: V3TableAnalysis[];
  edits: Record<number, { key: string; columns: { gridStart: number; key: string; label: string }[] }>;
  busy: boolean;
  onEdit: (e: Record<number, { key: string; columns: { gridStart: number; key: string; label: string }[] }>) => void;
  onApply: (indexes: number[]) => void;
  onClose: () => void;
}) {
  const data = tables.filter((t) => t.dataTable);
  const layout = tables.length - data.length;
  return (
    <div className="rounded-xl border border-cyan-200 bg-white p-3 text-sm">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-slate-800"><Table2 className="size-4 text-cyan-700" />Bảng dữ liệu ({data.length})</h3>
        <button type="button" onClick={onClose} aria-label="Đóng"><X className="size-4 text-slate-400" /></button>
      </div>
      {layout > 0 && <p className="mb-2 text-xs text-slate-500">{layout} bảng không có viền ngoài đầy đủ (quốc hiệu, khối ký…) được bỏ qua.</p>}
      {data.map((t) => {
        const edit = edits[t.index];
        if (!edit) return null;
        const setEdit = (patch: Partial<typeof edit>) => onEdit({ ...edits, [t.index]: { ...edit, ...patch } });
        return (
          <div key={t.index} className="mb-3 rounded-lg border border-slate-200 p-2">
            <div className="mb-1 flex items-center gap-2 text-xs">
              <b>Bảng {t.index + 1}</b>
              <span className="text-slate-500">{t.rowCount} dòng · header {t.headerRows} dòng · {t.columns.length} cột</span>
              {t.scanned && <span className="rounded bg-emerald-100 px-1 text-emerald-700">đã quét</span>}
            </div>
            <label className="mb-1 block text-xs text-slate-600">Tên bảng
              <input className="mt-0.5 w-full rounded border border-slate-300 p-1 font-mono" disabled={t.scanned} value={edit.key} onChange={(e) => setEdit({ key: e.target.value.trim() })} />
            </label>
            {edit.columns.map((c, i) => (
              <div key={c.gridStart} className="mb-1 flex gap-1 text-xs">
                <input className="w-1/2 rounded border border-slate-300 p-1" value={c.label}
                  onChange={(e) => setEdit({ columns: edit.columns.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                <input className="w-1/2 rounded border border-slate-300 p-1 font-mono text-cyan-800" value={c.key}
                  onChange={(e) => setEdit({ columns: edit.columns.map((x, j) => (j === i ? { ...x, key: e.target.value.trim() } : x)) })} />
              </div>
            ))}
            {t.warnings.map((w) => <p key={w} className="text-xs text-amber-700">⚠ {w}</p>)}
            <Button size="sm" variant="outline" className="mt-1 w-full" disabled={busy} onClick={() => onApply([t.index])}>
              {t.scanned ? "Quét lại bảng này" : "Tạo biến cho bảng này"}
            </Button>
          </div>
        );
      })}
      {data.length > 1 && <Button size="sm" className="w-full" disabled={busy} onClick={() => onApply(data.map((t) => t.index))}>Quét tất cả bảng</Button>}
    </div>
  );
}
