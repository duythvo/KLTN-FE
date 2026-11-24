import { useState } from "react";
import { PenTool } from "lucide-react";
import type { FieldSchema, MarkerFieldType, SignerKind } from "@/services/formTemplate.types";
import { applyPreset, presetOf, VALIDATION_PRESETS } from "@/features/formTemplates/validationPresets";
import { ADMINISTRATIVE_DATE_FORMAT, ADMINISTRATIVE_DATE_LABEL } from "@/features/formTemplates/dateFormats";
import { groupedEntries, isListEntry, isSignatureEntry, SIGNER_KINDS, SIGNER_ROLES, signerLabel, systemColumn, type CatalogEntry } from "./eesCatalog";
import { useEesEditor } from "./eesEditorContext";
import { ColumnChip } from "./TableColumnsEditor";
import { TYPE_LABELS } from "./fields";


const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:outline-2 focus:outline-[#21409A]";
const label = "block text-xs font-medium text-slate-700";

/**
 * Dữ liệu của biến — hai ô chọn nối tiếp cho ngắn: ① lấy từ đâu (người điền nhập / một nhóm "Dữ liệu thông minh"),
 * ② kiểu dữ liệu hoặc mục dữ liệu của nhóm đó.
 */
export function DataOrigin({ field, path, onChange }: { field: FieldSchema; path: string; onChange: (patch: Partial<FieldSchema>) => void }) {
  const ees = useEesEditor()!;
  const place: "value" | "list" | "signature" = field.type === "table" ? "list" : field.type === "signature" || field.type === "image" ? "signature" : "value";
  const fits = (e: CatalogEntry) => (place === "list" ? isListEntry(e) : place === "signature" ? isSignatureEntry(e) : !isListEntry(e) && !isSignatureEntry(e));
  const groups = groupedEntries(ees.catalog, ees.slot).map((g) => ({ ...g, entries: g.entries.filter(fits) })).filter((g) => g.entries.length);
  const system = field.source?.kind === "system";
  const current = system ? groups.find((g) => g.entries.some((e) => e.key === field.source!.key))?.id ?? "" : "manual";
  // nhóm đang xem (chọn nhóm chưa đổi dữ liệu: chờ chọn mục ở ô ②)
  const [group, setGroup] = useState(current);
  const shown = group === current || group === "manual" ? current : group;
  if (field.compute) return <ComputeInfo field={field} onChange={onChange} />;
  const adminDate = field.type === "date" && field.format === ADMINISTRATIVE_DATE_FORMAT;
  const toManual = (t?: string) => {
    const manual: Partial<FieldSchema> = { source: undefined, ...(field.columns ? { columns: field.columns.map((c) => ({ ...c, source: undefined })) } : {}) };
    if (place !== "value") return onChange(manual);
    if (t === "admin_date") return onChange({ ...manual, ...applyPreset(field, undefined), type: "date", format: ADMINISTRATIVE_DATE_FORMAT });
    const type = (t ?? (system ? "text" : field.type)) as MarkerFieldType;
    onChange({ ...manual, ...applyPreset(field, undefined), type, format: undefined,
      ...(type === "select" ? { options: field.options?.length ? field.options : ["Lựa chọn 1"] } : { options: undefined, optionKeys: undefined }) });
  };
  const entries = groups.find((g) => g.id === shown)?.entries ?? [];
  return (
    <div className="space-y-3">
      <label className={label}>Lấy dữ liệu từ
        <select aria-label="Lấy dữ liệu từ" className={input} value={group === current ? current : group} onChange={(e) => {
          setGroup(e.target.value);
          if (e.target.value === "manual" && system) toManual();
        }}>
          <option value="manual">Người điền nhập</option>
          <optgroup label="Hệ thống tự lấy">
            {groups.map((g) => <option key={g.id} value={g.id}>{g.id === "__slot" ? "Của chức năng" : g.label} ({g.entries.length})</option>)}
          </optgroup>
        </select>
      </label>
      {shown === "manual" ? (
        place === "value" && (
          <label className={label}>Kiểu dữ liệu
            <select aria-label="Kiểu dữ liệu" className={input} value={adminDate ? "admin_date" : field.type} onChange={(e) => toManual(e.target.value)}>
              {MANUAL_TYPES.flatMap((t) => t === "date"
                ? [<option key={t} value={t}>{TYPE_LABELS[t]}</option>, <option key="admin_date" value="admin_date">{ADMINISTRATIVE_DATE_LABEL}</option>]
                : [<option key={t} value={t}>{TYPE_LABELS[t]}</option>])}
            </select>
          </label>
        )
      ) : (
        <label className={label}>Dữ liệu
          <select aria-label="Dữ liệu" className={`${input} ${system && shown === current ? "" : "border-amber-400 bg-amber-50"}`}
            value={system && shown === current ? field.source!.key : ""} onChange={(e) => { if (e.target.value) { ees.applyEntry(path, e.target.value); setGroup(shown); } }}>
            {!(system && shown === current) && <option value="">— Chọn dữ liệu —</option>}
            {entries.map((e) => <option key={e.key} value={e.key}>{e.label}{e.params?.length ? " …" : ""}</option>)}
          </select>
        </label>
      )}
      {place === "value" && shown !== "manual" && <p className="text-[11px] text-slate-500">Danh sách (vd danh sách đạt danh hiệu): đặt vào bảng — Quét tự động → Quét bảng. Chữ ký: Chèn → Ô chữ ký.</p>}
      {system && shown === current ? <SystemData field={field} onChange={onChange} /> : shown === "manual" && !field.columns && place === "value" && <ManualRules field={field} onChange={onChange} withType={false} />}
      {!system && shown === "manual" && field.type !== "signature" && <FillBy field={field} onChange={onChange} />}
    </div>
  );
}

/** Dữ liệu hệ thống đã chọn: tên, tham số (danh hiệu, mốc, phạm vi…), cột của danh sách. */
function SystemData({ field, onChange }: { field: FieldSchema; onChange: (patch: Partial<FieldSchema>) => void }) {
  const ees = useEesEditor()!;
  const entry = ees.catalog.entries.find((e) => e.key === field.source?.key);
  if (!entry) return <p className="text-xs text-rose-700">Dữ liệu “{field.source?.key}” không còn trong danh mục — chọn lại.</p>;
  const params = field.source?.params ?? {};
  const setParam = (name: string, value: string) => onChange({ source: { ...field.source!, params: { ...params, [name]: value } } });
  const fromPage = !entry.server;
  return (
    <div className="space-y-2 rounded-lg border border-teal-200 bg-teal-50/50 p-2 text-xs">
      <p className="text-teal-800">{fromPage ? "Trang của chức năng gửi kèm khi xuất" : "Hệ thống tự lấy theo đợt / đơn vị / người của văn bản"}</p>
      {entry.params?.map((p) => (
        <label key={p.name} className={label}>{p.label}
          <select aria-label={p.label} className={input} value={params[p.name] ?? ""} onChange={(e) => setParam(p.name, e.target.value)}>
            {!params[p.name] && <option value="">— Chọn —</option>}
            {p.options.length
              ? p.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)
              : ees.signatureFields.map((s) => <option key={s.name} value={s.name}>{s.label || s.name}</option>)}
          </select>
        </label>
      ))}
      {field.columns && entry.columns && (
        <div className="space-y-1.5" data-column-mapping>
          <p className="font-medium text-slate-700">Nối cột trong Word ← cột của danh sách</p>
          <ol className="space-y-1">
            {field.columns.map((c, i) => (
              <li key={c.name} className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-1.5">
                <ColumnChip index={i} />
                <span className="w-24 shrink-0 truncate font-medium text-slate-800" title={c.label}>{c.label || c.name}</span>
                <span aria-hidden className="text-slate-400">←</span>
                <select aria-label={`Cột ${i + 1} ${c.label}`} className={`min-w-0 flex-1 rounded border bg-white p-1 ${c.source ? "border-slate-300" : "border-amber-400 bg-amber-50"}`} value={c.source?.key ?? ""}
                  onChange={(e) => {
                    const col = entry.columns!.find((x) => x.key === e.target.value)!;
                    onChange({ columns: field.columns!.map((x, j) => (j === i ? { ...systemColumn(col, x.name), label: x.label } : x)) });
                  }}>
                  {!c.source && <option value="">— Chọn cột —</option>}
                  {entry.columns!.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                </select>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

const MANUAL_TYPES: MarkerFieldType[] = ["text", "textarea", "number", "currency", "date", "select", "email", "tel", "idNumber", "file"];

/** Bước 2 (người điền nhập): kiểu dữ liệu + cách kiểm tra. */
export function ManualRules({ field, onChange, withType = true }: { field: FieldSchema; onChange: (patch: Partial<FieldSchema>) => void; withType?: boolean }) {
  const preset = presetOf(field);
  const adminDate = field.type === "date" && field.format === ADMINISTRATIVE_DATE_FORMAT;
  // a text variable can take any preset (it switches to the preset's type: điểm → số, xếp loại → danh sách chọn…)
  const presets = field.type === "text" ? VALIDATION_PRESETS : VALIDATION_PRESETS.filter((p) => p.types.includes(field.type) || p.id === field.preset);
  return (
    <>
      {withType && <label className={label}>Kiểu dữ liệu
        <select aria-label="Kiểu dữ liệu" className={input} value={adminDate ? "admin_date" : field.type} onChange={(e) => {
          const v = e.target.value;
          if (v === "admin_date") return onChange({ ...applyPreset(field, undefined), type: "date", format: ADMINISTRATIVE_DATE_FORMAT });
          const type = v as MarkerFieldType;
          onChange({ ...applyPreset(field, undefined), type, format: undefined, ...(type === "select" ? { options: field.options?.length ? field.options : ["Lựa chọn 1"] } : { options: undefined, optionKeys: undefined }) });
        }}>
          {MANUAL_TYPES.flatMap((t) => t === "date"
            ? [<option key={t} value={t}>{TYPE_LABELS[t]}</option>, <option key="admin_date" value="admin_date">{ADMINISTRATIVE_DATE_LABEL}</option>]
            : [<option key={t} value={t}>{TYPE_LABELS[t]}</option>])}
        </select>
      </label>}
      {presets.length > 0 && (
        <label className={label}>Kiểm tra dữ liệu
          <select aria-label="Kiểm tra dữ liệu" className={input} value={field.preset ?? ""} onChange={(e) => onChange(applyPreset(field, e.target.value || undefined))}>
            <option value="">Không kiểm tra thêm</option>
            {presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          {preset?.hint && <span className="mt-1 block font-normal text-slate-500">Người điền cần nhập {preset.hint}.</span>}
        </label>
      )}
      {preset?.askMax && (
        <label className={label}>Điểm tối đa
          <input type="number" min={0} aria-label="Điểm tối đa" className={input} value={field.max ?? ""}
            onChange={(e) => onChange({ max: e.target.value === "" ? undefined : Number(e.target.value) })} />
        </label>
      )}
    </>
  );
}

/** Ô tự tính (bảng chấm điểm): cộng / lấy mức đã chọn từ các ô khác; người điền không nhập. */
function ComputeInfo({ field, onChange }: { field: FieldSchema; onChange: (patch: Partial<FieldSchema>) => void }) {
  const c = field.compute!;
  return (
    <div className="space-y-1 rounded-lg border border-indigo-200 bg-indigo-50/60 p-2 text-xs text-indigo-950">
      <p className="font-semibold">{c.op === "pick" ? "Lấy mức đã chọn (chỉ chọn 1 mức)" : "Tự cộng"} từ {c.of.length} ô</p>
      <p className="break-words font-mono text-[11px] text-indigo-800">{c.of.join(" + ")}</p>
      <button type="button" className="underline" onClick={() => onChange({ compute: undefined })}>Chuyển thành ô người điền nhập</button>
    </div>
  );
}

/** Ai điền ô này: người lập (khi điền / gửi) hay người ký ở một bước (cột BGH chấm, nhận xét của lãnh đạo…). */
function FillBy({ field, onChange }: { field: FieldSchema; onChange: (patch: Partial<FieldSchema>) => void }) {
  const ees = useEesEditor()!;
  const steps = Math.max(3, ...ees.signatureFields.map((f) => f.signer?.step ?? 0));
  return (
    <label className={label}>Ai điền ô này
      <select aria-label="Ai điền" className={input} value={field.fillStep ?? 0} onChange={(e) => onChange({ fillStep: Number(e.target.value) || undefined })}>
        <option value={0}>Người lập (khi điền / gửi ký)</option>
        {Array.from({ length: steps }, (_, i) => <option key={i + 1} value={i + 1}>Người ký ở bước {i + 1} (điền rồi mới ký)</option>)}
      </select>
    </label>
  );
}

/** Ô chữ ký: ai ký, ở bước thứ mấy. */
export function SignerFields({ field, maxStep, onChange }: { field: FieldSchema; maxStep: number; onChange: (patch: Partial<FieldSchema>) => void }) {
  const signer = field.signer;
  const kind = SIGNER_KINDS.find((k) => k.value === signer?.kind);
  const set = (patch: Partial<NonNullable<FieldSchema["signer"]>>) =>
    onChange({ signer: { kind: signer?.kind ?? "CREATOR", step: signer?.step ?? 1, ...signer, ...patch } });
  return (
    <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900"><PenTool className="size-3.5" />Luồng ký</p>
      <label className={label}>Ai ký ô này?
        <select aria-label="Người ký" className={input} value={signer?.kind ?? ""} onChange={(e) => {
          if (!e.target.value) return onChange({ signer: undefined });
          const k = e.target.value as SignerKind;
          const needsRole = SIGNER_KINDS.find((x) => x.value === k)?.needsRole;
          set({ kind: k, role: needsRole ? SIGNER_ROLES.find((r) => r.scope === (k === "UNIT_ROLE" ? "unit" : "school"))?.value : undefined });
        }}>
          <option value="">Không ký trong hệ thống (chèn ảnh có sẵn)</option>
          {SIGNER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </label>
      {kind?.needsRole && (
        <label className={label}>Vai trò
          <select aria-label="Vai trò người ký" className={input} value={signer?.role ?? ""} onChange={(e) => set({ role: e.target.value })}>
            {SIGNER_ROLES.filter((r) => r.scope === (signer?.kind === "UNIT_ROLE" ? "unit" : "school")).map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </label>
      )}
      {signer && (
        <label className={label}>Thứ tự ký
          <select aria-label="Thứ tự ký" className={input} value={signer.step} onChange={(e) => set({ step: Number(e.target.value) })}>
            {Array.from({ length: Math.min(20, maxStep + 1) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>Bước {n}</option>)}
          </select>
          <span className="mt-1 block font-normal text-slate-500">Cùng bước = ký song song. Xem cả luồng ở nút “Luồng ký”.</span>
        </label>
      )}
    </div>
  );
}

/** "Luồng ký": các ô chữ ký theo thứ tự bước; ô cùng bước ký song song. */
export function SignFlowCard({ fields, onStep, onSelect, onClose }: {
  fields: FieldSchema[]; onStep: (name: string, step: number) => void; onSelect: (name: string) => void; onClose: () => void;
}) {
  const configured = fields.filter((f) => f.signer).sort((a, b) => a.signer!.step - b.signer!.step);
  const steps = [...new Set(configured.map((f) => f.signer!.step))];
  const missing = fields.filter((f) => !f.signer);
  return (
    <section className="overflow-hidden rounded-xl border border-emerald-300 bg-white ring-1 ring-emerald-200" data-sign-flow>
      <header className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
        <PenTool className="size-4" /><span className="flex-1">Luồng ký</span>
        <button type="button" onClick={onClose} aria-label="Đóng luồng ký" className="rounded px-2 text-emerald-900 hover:bg-white/70">×</button>
      </header>
      <div className="space-y-2 p-3 text-xs">
        {fields.length === 0 && <p className="text-slate-600">Chưa có ô chữ ký. Dùng “Chèn → Ô chữ ký” hoặc quét chữ “Ký tên” rồi chọn dữ liệu chữ ký.</p>}
        <ol className="space-y-2">
          {steps.map((step) => (
            <li key={step} className="rounded-lg border border-slate-200 p-2">
              <p className="mb-1 font-semibold text-slate-700">Bước {step}{configured.filter((f) => f.signer!.step === step).length > 1 ? " · ký song song" : ""}</p>
              {configured.filter((f) => f.signer!.step === step).map((f) => (
                <div key={f.name} className="flex items-center gap-1 py-0.5">
                  <button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => onSelect(f.name)}>
                    <b>{f.label || f.name}</b> — {signerLabel(f.signer)}
                  </button>
                  <button type="button" aria-label={`Ký sớm hơn: ${f.label}`} disabled={step <= 1} onClick={() => onStep(f.name, step - 1)}
                    className="rounded border border-slate-200 px-1.5 disabled:opacity-30">↑</button>
                  <button type="button" aria-label={`Ký muộn hơn: ${f.label}`} disabled={step >= 20} onClick={() => onStep(f.name, step + 1)}
                    className="rounded border border-slate-200 px-1.5 disabled:opacity-30">↓</button>
                </div>
              ))}
            </li>
          ))}
        </ol>
        {missing.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-900">
            <p className="font-semibold">Chưa chọn người ký ({missing.length}) — ô này chỉ chèn ảnh có sẵn khi xuất:</p>
            {missing.map((f) => <button key={f.name} type="button" className="mr-2 underline" onClick={() => onSelect(f.name)}>{f.label || f.name}</button>)}
          </div>
        )}
        {steps.length > 1 && steps.some((s, i) => s !== i + 1) && <p className="text-slate-500">Các bước bị trống sẽ được bỏ qua: hệ thống ký theo thứ tự tăng dần.</p>}
      </div>
    </section>
  );
}
