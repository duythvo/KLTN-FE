import { useEffect, useMemo, useState } from "react";
import type { FieldSchema, MarkerFieldType } from "@/services/formTemplate.types";
import { MARKER_FIELD_TYPES } from "@/services/formTemplate.types";
import type { FieldCandidate, ScanResult } from "@/lib/docx-scan";
import { compileDocx } from "@/lib/docx-scan";
import { candidateAtSlot, documentSlots, mergeCandidates } from "@/lib/docx-scan/review";
import { MarkerDocxPreview } from "./MarkerDocxPreview";
import { Button } from "@/components/ui/button";
import { TYPE_LABELS } from "../fieldLabels";

const inputClass = "w-full rounded border border-slate-300 bg-white p-2 text-sm focus:outline-2 focus:outline-[#21409A]";
interface Props { scan: ScanResult; initial?: FieldCandidate[]; original: File; saving?: boolean; onSave: (fields: FieldCandidate[], compiled: Blob) => Promise<void> }
export function TemplateScanReview({ scan, initial, original, saving, onSave }: Props) {
  const [fields, setFields] = useState(initial ?? scan.candidates);
  const [ignored, setIgnored] = useState<Set<string>>(new Set());
  const [reviewed, setReviewed] = useState(false);
  const [selected, setSelected] = useState("");
  const [preview, setPreview] = useState<Blob | null>(original);
  const [error, setError] = useState("");
  const [valid, setValid] = useState(false);
  const [slotId, setSlotId] = useState("");
  const [slotLabel, setSlotLabel] = useState("");
  const [slotType, setSlotType] = useState<MarkerFieldType>("signature");
  const [placementId, setPlacementId] = useState("");
  const slots = useMemo(() => documentSlots(scan.source), [scan.source]);
  const accepted = useMemo(() => fields.filter(f => !ignored.has(f.id)), [fields, ignored]);
  useEffect(() => {
    let canceled = false;
    const timer = setTimeout(() => {
      setValid(false);
      void compileDocx(scan.source, accepted).then(blob => { if (!canceled) { setPreview(blob); setError(""); setValid(true); } }).catch(e => { if (!canceled) setError(e instanceof Error ? e.message : String(e)); });
    }, 350);
    return () => { canceled = true; clearTimeout(timer); };
  }, [scan.source, accepted]);
  const change = (id: string, patch: Partial<FieldSchema>) => { setReviewed(false); setFields(prev => prev.map(c => c.id === id ? { ...c, field: { ...c.field, ...patch } } : c)); };
  const save = async () => {
    try { setError(""); await onSave(accepted, await compileDocx(scan.source, accepted)); }
    catch (e) { setError(e instanceof Error ? e.message : "Không lưu được template."); }
  };
  return <div className="space-y-4">
    {scan.warnings.length > 0 && <details className="rounded border border-amber-300 bg-amber-50 p-3"><summary>Cần kiểm tra ({scan.warnings.length})</summary><ul className="list-disc space-y-1 pl-5 text-sm">{scan.warnings.map((w, i) => <li key={i}>{w.message}</li>)}</ul></details>}
    {error && <p role="alert" className="rounded border border-red-300 p-3 text-red-700">{error}</p>}
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(320px,440px)_minmax(0,1fr)]">
      <section aria-label="Danh sách biến" className="space-y-3">
        <h2 className="text-xl font-semibold">Duyệt biến ({accepted.length})</h2>
        {fields.length === 0 && <p>Chưa tìm thấy biến. Bạn có thể thêm biến vào vị trí tài liệu bên dưới.</p>}
        <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          {fields.map(c => <article key={c.id} id={`candidate-${c.field.name}`} className={`space-y-2 rounded border p-3 ${selected === c.field.name ? "border-[#21409A]" : "border-slate-200"} ${ignored.has(c.id) ? "opacity-60" : ""}`}>
            <div className="flex items-center justify-between gap-2"><button type="button" className="text-left font-semibold text-[#21409A]" onClick={() => setSelected(c.field.name)}>{c.field.label}</button><span className="text-sm">{Math.round(c.field.confidence * 100)}%{c.requiresConfirmation ? " · Cần duyệt" : ""}</span></div>
            <label className="block text-sm">Tên biến<input aria-label={`Tên biến ${c.id}`} className={inputClass} value={c.field.name} onChange={e => change(c.id, { name: e.target.value })} /></label>
            <label className="block text-sm">Nhãn<input className={inputClass} value={c.field.label} onChange={e => change(c.id, { label: e.target.value })} /></label>
            <label className="block text-sm">Kiểu dữ liệu<select className={inputClass} value={c.field.type} onChange={e => change(c.id, { type: e.target.value as MarkerFieldType })}>{MARKER_FIELD_TYPES.map(type => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}</select></label>
            <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!c.field.required} onChange={e => change(c.id, { required: e.target.checked })} />Bắt buộc</label>
            {["select", "radio", "checkbox"].includes(c.field.type) && <label className="block text-sm">Lựa chọn (mỗi dòng một giá trị)<textarea className={inputClass} value={c.field.options?.join("\n") ?? ""} onChange={e => change(c.id, { options: e.target.value.split("\n").filter(Boolean) })} /></label>}
            {c.field.type === "table" && <div className="space-y-2"><p className="text-sm font-medium">Các cột</p>{c.field.columns?.map((column, i) => <label key={column.name} className="block text-sm">{column.label}<select className={inputClass} value={column.type} onChange={e => change(c.id, { columns: c.field.columns!.map((col, index) => index === i ? { ...col, type: e.target.value as MarkerFieldType } : col) })}>{MARKER_FIELD_TYPES.filter(t => !["table", "signature"].includes(t)).map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select></label>)}</div>}
            {c.field.type === "signature" && <label className="block text-sm">Độ rộng chữ ký (pt)<input type="number" min="1" max="2000" className={inputClass} value={c.field.signature?.widthPt ?? 120} onChange={e => change(c.id, { signature: { ...c.field.signature, widthPt: Number(e.target.value) } })} /></label>}
            <p className="whitespace-pre-wrap break-words text-sm text-slate-600">{c.context}</p>
            <div className="flex flex-wrap gap-2"><button type="button" className="rounded border px-2 py-1 text-sm" onClick={() => { setIgnored(prev => { const next = new Set(prev); if (next.has(c.id)) next.delete(c.id); else next.add(c.id); return next; }); setReviewed(false); }}>{ignored.has(c.id) ? "Khôi phục" : "Bỏ qua"}</button>
              {c.bindings.length===0&&<button type="button" className="rounded border px-2 py-1 text-sm" onClick={()=>{setPlacementId(c.id);setSlotLabel(c.field.label);setSlotType(c.field.type);document.getElementById("marker-slot-picker")?.setAttribute("open","");document.getElementById("marker-slot-picker")?.scrollIntoView({block:"nearest"});}}>Chọn vị trí cho biến cũ</button>}
              <select aria-label={`Gộp ${c.field.name}`} className="min-w-0 max-w-full rounded border text-sm" value="" onChange={e => { const target = fields.find(f => f.id === e.target.value); if (!target) return; try { const merged = mergeCandidates(target, c); setFields(prev => prev.filter(f => f.id !== c.id).map(f => f.id === target.id ? merged : f)); setReviewed(false); } catch (err) { setError(String(err)); } }}><option value="">Gộp vào biến…</option>{accepted.filter(f => f.id !== c.id && f.field.type === c.field.type && !["table", "radio"].includes(f.field.type)).map(f => <option key={f.id} value={f.id}>{f.field.name}</option>)}</select>
            </div>
          </article>)}
        </div>
        <details id="marker-slot-picker" className="rounded border p-3"><summary>Thêm biến tại vị trí trong Word</summary><div className="mt-3 space-y-2"><label className="block text-sm">Vị trí<select className={inputClass} value={slotId} onChange={e => setSlotId(e.target.value)}><option value="">Chọn đoạn hoặc ô…</option>{slots.map(slot => <option key={slot.id} value={slot.id}>{slot.label}</option>)}</select></label><label className="block text-sm">Nhãn biến<input className={inputClass} value={slotLabel} onChange={e => setSlotLabel(e.target.value)} /></label><label className="block text-sm">Kiểu<select className={inputClass} value={slotType} onChange={e => setSlotType(e.target.value as MarkerFieldType)}>{MARKER_FIELD_TYPES.filter(t => !["table", "radio"].includes(t)).map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select></label><Button variant="outline" disabled={!slotId || !slotLabel.trim()} onClick={() => { const slot = slots.find(s => s.id === slotId)!; setFields(prev => {const next=candidateAtSlot(scan.source,slot,slotLabel.trim(),slotType,prev);const old=prev.find(c=>c.id===placementId);return old?prev.map(c=>c.id===placementId?{...old,bindings:next.bindings,requiresConfirmation:false}:c):[...prev,next];}); setPlacementId("");setReviewed(false); setSlotLabel(""); }}> {placementId?"Xác nhận vị trí":"Thêm biến"}</Button></div></details>
        <label className="flex items-start gap-2"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} className="mt-1" />Tôi đã duyệt tên, kiểu và vị trí các biến được chọn.</label>
        <Button className="bg-[#21409A] text-white" disabled={!reviewed || !valid || accepted.length === 0 || saving} onClick={() => void save()}>{saving ? "Đang lưu…" : "Lưu template"}</Button>
      </section>
      <MarkerDocxPreview file={preview} selected={selected} onSelect={name => { setSelected(name); document.getElementById(`candidate-${name}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} />
    </div>
  </div>;
}
