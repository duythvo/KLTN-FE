import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SuperDocEditor } from "@superdoc-dev/react";
import "@superdoc-dev/react/style.css";
import type { SuperDoc } from "superdoc";
import { toast } from "sonner";
import { CheckCircle2, ImageIcon, ListChecks, Move, PenLine, Table2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FieldSchema, V3TextWrap } from "@/services/formTemplate.types";
import { FIELD_NAME, uniqueName, variableKey } from "@/lib/docx-scan/markers";
import type { DocxEditorAdapter, PlacedImage, PlacedVariable } from "./adapter";
import { SuperDocAdapter } from "./superDocAdapter";
import { v3TemplateApi, type V3TableAnalysis } from "./api";
import { badgeCss, cleanLabel, isChoiceType, isPictureType, reconcile, suggestField, tableField } from "./fields";
import { FieldEditor, FieldList, PanelFrame, SweepCard, TablePanel, type Sweep, type TableEdits } from "./VariablePanel";
import { suggestSource, typeForSource, type SmartType } from "./sources";

export interface TemplateDocxEditorProps {
  file: File;
  initialFields?: FieldSchema[];
  saving?: boolean;
  onSave: (fields: FieldSchema[], compiled: Blob) => Promise<void>;
  onDirty?: () => void;
}

type Moving = { kind: "variable"; id: string; name: string } | { kind: "image"; imageId: string; name: string };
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
  const [tableEdits, setTableEdits] = useState<TableEdits>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<string[] | null>(null);
  /** last layout chosen per floating text variable (the text box itself lives in the DOCX) */
  const [textWraps, setTextWraps] = useState<Record<string, V3TextWrap>>({});
  const [collapsed, setCollapsed] = useState(false);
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

  /** Variable key of a painted content control: kltn:key, kltn:key:option, kltn:table.col, kltn:table:tableKey. */
  const keyOfTag = (tag: string) => {
    const rest = tag.slice(5);
    return rest.startsWith("table:") ? rest.slice(6) : rest.split(":")[0].split(".")[0];
  };

  const selectField = (name: string, reveal = true) => {
    setSelected(name);
    setSweep(null);
    setCollapsed(false);
    if (!reveal) return;
    const f = fields.find((x) => x.name === name);
    const first = placed.find((p) => (f?.type === "table" ? p.tableKey === name : p.key === name));
    if (first) adapter.current?.revealVariable(first.id);
  };

  const onDocumentMouseUp = (e: React.MouseEvent) => {
    const a = adapter.current;
    if (!a) return;
    const badge = (e.target as HTMLElement).closest<HTMLElement>('[data-sdt-tag^="kltn:"]');
    window.setTimeout(async () => {
      const sel = await a.getSelection().catch(() => null);
      if (!sel || sel.empty || moving || sel.text.length > 300) {
        // A plain click on a variable badge opens it in the right-hand column.
        if (!moving && badge?.dataset.sdtTag) {
          const key = keyOfTag(badge.dataset.sdtTag);
          if (fields.some((f) => f.name === key)) selectField(key, false);
        }
        return;
      }
      const draft = suggestField(sel.text, names);
      const source = suggestSource(draft.label);
      if (source?.smartType) {
        Object.assign(draft, source, { type: typeForSource(source.smartType as SmartType, source.userFieldKey, draft.type) });
      }
      const firstChoice = fields.find((f) => isChoiceType(f.type))?.name ?? "";
      setSweep({ text: sel.text, draft, mode: "after", choiceTarget: firstChoice });
      setSelected(null);
      setCollapsed(false);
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

  const occurrences = (name: string) => placed.filter((p) => p.key === name && (p.kind === "scalar" || p.kind === "option"));

  return (
    <div className={`kltn-v3-editor grid h-[calc(100vh-170px)] min-h-[640px] grid-cols-1 gap-3 ${collapsed ? "lg:grid-cols-[1fr_48px]" : "lg:grid-cols-[1fr_400px]"}`}>
      <style>{css}</style>
      <section className="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
          <span className="text-xs text-slate-500">Quét chuột lên chữ để tạo biến · bấm vào biến để cấu hình ở cột bên phải.</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onMouseDown={(e) => e.preventDefault()} onClick={() => insertPicture("signature")}><PenLine className="size-4 text-emerald-600" />Ô chữ ký</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onMouseDown={(e) => e.preventDefault()} onClick={() => insertPicture("image")}><ImageIcon className="size-4 text-teal-600" />Ô ảnh</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={scanTables}><Table2 className="size-4 text-cyan-700" />Quét bảng</Button>
            <Button size="sm" variant="outline" disabled={!ready || !!busy} onClick={() => void check().then((r) => { setReport(r); setCollapsed(false); })}><ListChecks className="size-4" />Kiểm tra</Button>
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

        {sweep && !moving && (
          <SweepCard sweep={sweep} fields={fields} busy={!!busy} onChange={setSweep} onClose={() => setSweep(null)}
            onCreate={createFromSweep} onCreateChoice={createChoiceGroup} onAddChoice={addChoiceOption} />
        )}

        {tables && (
          <TablePanel tables={tables} edits={tableEdits} busy={!!busy} onEdit={setTableEdits} onApply={applyTables} onClose={() => setTables(null)} />
        )}

        {selectedField && !sweep && (
          <FieldEditor
            key={selectedField.name}
            field={selectedField}
            image={imageOf(selectedField.name)}
            occurrences={occurrences(selectedField.name)}
            textWrap={isFloating(selectedField.name) ? textWraps[selectedField.name] ?? "Square" : "Inline"}
            onTextLayout={(wrap, widthPt) => setTextLayout(selectedField.name, wrap, widthPt)}
            busy={!!busy}
            onChange={(patch) => updateField(selectedField.name, patch)}
            onRename={(n) => renameField(selectedField.name, n)}
            onDelete={() => deleteField(selectedField.name)}
            onMove={() => startMove(selectedField.name)}
            onPlaceAgain={() => addAgain(selectedField.name)}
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
