import { Button } from "@/components/ui/button";
import { Table,TableBody,TableCell,TableHead,TableHeader,TableRow } from "@/components/ui/table";
import { prefillValues,sourceLabel,type PrefillContext } from "@/features/templateEditorV3/sources";
import { computeValues } from "../computed";
/** Rows come from a list (innovations of the round, a system list such as people with a title): no row is added or removed by hand. */
const listSource = (field: FieldSchema) => field.source?.kind === "innovations" || field.source?.kind === "system" && !!field.columns;
import type { FieldSchema } from "@/services/formTemplate.types";
import { useRef,useState } from "react";
import type { MarkerFormValues } from "../markerFormValidation";
import { formatVietnameseDecimal,isRecord,markerFormSchema,valueIssues } from "../markerFormValidation";
import { sampleSignature,sampleValues } from "../markerSampleValues";
import { exportTableFile, readTableFile } from "../markerTableSpreadsheet";
import { FileAttachmentInput } from "./FileAttachmentInput";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

const inputClass = "w-full rounded border border-slate-300 bg-white p-2 text-slate-900 disabled:opacity-100 disabled:cursor-default focus:outline-2 focus:outline-[#21409A]";
interface ImageInputProps { id: string; value: unknown; drawing: boolean; onChange: (value: unknown) => void }
function ImageInput({ id, value, drawing, onChange }: ImageInputProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pen = useRef(false);
  const [error, setError] = useState("");
  const upload = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type) || file.size > 4 * 1024 * 1024) { setError("Chọn ảnh PNG/JPEG không quá 4 MB."); return; }
    setError(""); const reader = new FileReader(); reader.onload = () => onChange(String(reader.result)); reader.onerror = () => setError("Không đọc được ảnh."); reader.readAsDataURL(file);
  };
  return <div className="space-y-2">
    <input id={id} type="file" accept="image/png,image/jpeg" onChange={e => upload(e.target.files?.[0])} />
    {typeof value === "string" && value && <img alt="Ảnh đã chọn" src={value} className="max-h-40 max-w-full border bg-white object-contain" />}
    {drawing && <details><summary>Vẽ chữ ký</summary><canvas ref={canvas} width={600} height={200} aria-label="Vùng vẽ chữ ký" className="mt-2 h-40 w-full max-w-xl touch-none rounded border bg-white"
      onPointerDown={e => { const context = canvas.current!.getContext("2d")!; const rect = e.currentTarget.getBoundingClientRect(); context.beginPath(); context.moveTo((e.clientX-rect.left)*600/rect.width,(e.clientY-rect.top)*200/rect.height); context.strokeStyle="#111"; context.lineWidth=3; context.lineCap="round"; pen.current=true; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (!pen.current) return; const rect=e.currentTarget.getBoundingClientRect(); const context=canvas.current!.getContext("2d")!; context.lineTo((e.clientX-rect.left)*600/rect.width,(e.clientY-rect.top)*200/rect.height); context.stroke(); }}
      onPointerUp={() => { if (pen.current) onChange(canvas.current!.toDataURL("image/png")); pen.current=false; }} onPointerCancel={() => { pen.current=false; }} /></details>}
    {value != null && value !== "" && <button type="button" className="rounded border px-3 py-1" onClick={() => { onChange(""); canvas.current?.getContext("2d")?.clearRect(0,0,600,200); }}>Xóa ảnh/chữ ký</button>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </div>;
}
interface FieldProps { field: FieldSchema; value: unknown; path: string; onChange: (value: unknown) => void; prefill?: PrefillContext; readOnly?: boolean }
function ValueInput({ field, value, path, onChange, prefill }: FieldProps) {
  if ((field.source || field.smartType || field.compute) && !listSource(field)) return <fieldset disabled className="min-w-0" data-source-locked>
    <ValueInput field={{ ...field, source: undefined, smartType: undefined, userFieldKey: undefined }} value={field.source?.kind === "score" && typeof value === "number" ? value.toFixed(1) : value} path={path} onChange={() => {}} prefill={prefill} />
  </fieldset>;
  const text = typeof value === "number" && field.source?.kind === "score" ? value.toFixed(1) : typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (field.type === "repeat") return <RepeatInput field={field} value={value} path={path} onChange={onChange} prefill={prefill} />;
  const hint = field.placeholder && <p className="text-sm text-slate-600">{field.placeholder}</p>;
  if (field.type === "signature" || field.type === "image") return <div className="space-y-2">{hint}<ImageInput id={path} value={value} drawing={field.type === "signature"} onChange={onChange} /></div>;
  if (field.type === "file") return <div className="space-y-2">{hint}<FileAttachmentInput id={path} value={value} onChange={onChange} /></div>;
  if (field.type === "textarea") return <textarea id={path} className={inputClass} rows={5} placeholder={field.placeholder} value={text} onChange={e => onChange(e.target.value)} />;
  if (field.type === "select") return <select id={path} className={inputClass} value={text} onChange={e => onChange(e.target.value)}><option value="">{field.placeholder || "Chọn…"}</option>{field.options?.map(option => <option key={option} value={option}>{option}</option>)}</select>;
  if (field.type === "radio" || field.type === "checkbox" && field.options) return <div className="space-y-2">{hint}<fieldset className="flex flex-wrap gap-4" aria-label={field.label}>{field.options?.map(option => <label key={option} className="flex items-center gap-2"><input type={field.type === "radio" ? "radio" : "checkbox"} name={path} value={option} checked={field.type === "radio" ? text === option : Array.isArray(value) && value.includes(option)} onChange={e => onChange(field.type === "radio" ? option : e.target.checked ? [...(Array.isArray(value) ? value : []), option] : (Array.isArray(value) ? value : []).filter(v => v !== option))} />{option}</label>)}</fieldset></div>;
  if (field.type === "checkbox") return <div className="space-y-2">{hint}<input id={path} type="checkbox" checked={value === true} onChange={e => onChange(e.target.checked)} /></div>;
  const type = field.type === "date" ? "date" : field.type === "number" || field.type === "currency" ? "number" : field.type === "email" ? "email" : field.type === "tel" ? "tel" : "text";
  return <div>{type === "date" && hint}<input id={path} className={inputClass} type={type} step="any" placeholder={field.placeholder} inputMode={field.type === "idNumber" ? "numeric" : undefined} value={text} onChange={e => onChange(e.target.value)} />{field.type === "currency" && text && Number.isFinite(Number(text)) && <p className="mt-1 text-sm text-slate-600">{formatVietnameseDecimal(text)}</p>}</div>;
}
function RepeatInput({ field, value, path, onChange, prefill }: FieldProps) {
  const items = Array.isArray(value) ? value.filter(isRecord) : [];
  const keys = useRef(new WeakMap<object, number>());
  const nextKey = useRef(0);
  const keyFor = (item: object) => {
    if (!keys.current.has(item)) keys.current.set(item, nextKey.current++);
    return keys.current.get(item)!;
  };
  return <div className="space-y-4">
    {items.map((item, index) => <section key={keyFor(item)} className="space-y-4 rounded-md border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-[#21409A]">{field.label} {index + 1}</h3>
        <Button hidden={listSource(field)} type="button" variant="outline" aria-label={`Xóa mục ${index + 1} của ${field.label}`} onClick={() => onChange(items.filter((_, i) => i !== index))}>Xóa mục</Button>
      </div>
      {(field.columns ?? []).map(child => <div key={child.name} className="space-y-2">
        <label className="block font-medium text-[#21409A]" htmlFor={`${path}.${index}.${child.name}`}>{child.label}{child.required ? " *" : ""}</label>
        <ValueInput field={child} value={item[child.name]} path={`${path}.${index}.${child.name}`} prefill={prefill}
          onChange={next => onChange(items.map((row, i) => {
            if (i !== index) return row;
            const updated = { ...row, [child.name]: next };
            keys.current.set(updated, keyFor(row));
            return updated;
          }))} />
      </div>)}
    </section>)}
    {!listSource(field) && items.length < (field.repeatable === false ? 1 : 100) && <Button type="button" variant="outline"
      onClick={() => onChange([...items, prefillValues(field.columns ?? [], prefill ?? {})])}>Thêm mục {field.label}</Button>}
  </div>;
}

function TableInput({ field, value, path, onChange, readOnly = false }: FieldProps) {
  const [error, setError] = useState("");
  const rows = Array.isArray(value) ? value.filter(isRecord) : [];
  const columns = field.columns ?? [];
  const lockedRows = readOnly || listSource(field);
  return <div className="space-y-3">
    <div className="overflow-x-auto"><Table className="w-full border-collapse text-sm"><TableHeader><TableRow>{columns.map(c => <TableHead key={c.name} className="border bg-slate-50 p-2 text-left text-[#21409A]">{c.label}</TableHead>)}<TableHead className={lockedRows ? "hidden" : "border p-2"}>Thao tác</TableHead></TableRow></TableHeader><TableBody>{rows.map((row,index) => <TableRow key={index}>{columns.map(column => <TableCell key={column.name} className="min-w-40 border p-2"><label className="sr-only" htmlFor={`${path}.${index}.${column.name}`}>{column.label} dòng {index+1}</label><ValueInput field={column} value={row[column.name]} path={`${path}.${index}.${column.name}`} onChange={next => onChange(rows.map((r,i) => i === index ? {...r,[column.name]:next} : r))} /></TableCell>)}<TableCell className={lockedRows ? "hidden" : "border p-2"}><button type="button" aria-label={`Xóa dòng ${index+1} của ${field.label}`} className="rounded border px-2 py-1" onClick={() => onChange(rows.filter((_,i) => i !== index))}>Xóa</button></TableCell></TableRow>)}</TableBody></Table></div>
    <div className={lockedRows ? "hidden" : "flex flex-wrap items-center gap-3"}><Button type="button" variant="outline" onClick={() => onChange([...rows,{}])}>Thêm dòng {field.label}</Button><Button type="button" variant="outline" onClick={() => void exportTableFile(field,rows)}>Xuất Excel {field.label}</Button><label className="cursor-pointer rounded border px-3 py-2">Nhập Excel<input className="sr-only" type="file" accept=".xlsx,.xls" onChange={e => { const file=e.target.files?.[0]; if (!file) return; setError(""); void readTableFile(field,file).then(onChange).catch(e => setError(getErrorMessage(e, COMMON_UI_MESSAGES.excelReadFailed))); e.target.value=""; }} /></label></div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </div>;
}
interface Props { fields: FieldSchema[]; initialValues?: MarkerFormValues; onChange?: (values: MarkerFormValues) => void; onSubmit?: (values: MarkerFormValues) => Promise<void>; readOnly?: boolean; onPreview?: (values: MarkerFormValues) => void; previewing?: boolean; prefill?: PrefillContext; submitLabel?: string }
export function MarkerTemplateForm({ fields, initialValues = {}, onChange, onSubmit, onPreview, previewing, prefill, readOnly = false, submitLabel = "Tạo & tải Word" }: Props) {
  // "Trường thông minh": empty fields start from the user's profile, the innovation, today's date or school year.
  const [values,setValues] = useState<MarkerFormValues>(() => readOnly ? initialValues : computeValues(fields, prefillValues(fields, prefill ?? {}, initialValues)).values);
  const user = prefill?.user, innovation = prefill?.innovation;
  // the profile / innovation usually arrive after the first render: fill what is still empty when they do
  const [prefilledFrom, setPrefilledFrom] = useState({ user, innovation });
  if (!readOnly && (prefilledFrom.user !== user || prefilledFrom.innovation !== innovation)) {
    setPrefilledFrom({ user, innovation });
    setValues(current => prefillValues(fields, { user, innovation }, current));
  }
  const [errors,setErrors] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  // ô tự tính (tổng điểm, mức đã chọn) cập nhật ngay khi nhập
  const change = (name: string, value: unknown) => { if (readOnly) return; const next=computeValues(fields,{...values,[name]:value}).values; setValues(next); onChange?.(next); };
  const fillSample = () => { const next=sampleValues(fields,values,sampleSignature()); setValues(next); onChange?.(next); setErrors([]); };
  return <form noValidate className="space-y-5" onSubmit={e => { e.preventDefault(); if (readOnly || !onSubmit) return; if (e.currentTarget.querySelector("[data-file-uploading]")) { setErrors(["Vui lòng chờ tệp tải lên hoàn tất."]); return; } const parsed=markerFormSchema(fields).safeParse(values); if (!parsed.success) { setErrors(parsed.error.issues.map(i => i.message)); return; } setErrors([]); setBusy(true); void onSubmit(parsed.data).catch(e => setErrors([getErrorMessage(e, COMMON_UI_MESSAGES.documentGenerateFailed)])).finally(() => setBusy(false)); }}>
    {errors.length > 0 && <div role="alert" tabIndex={-1} className="rounded border border-red-300 p-3 text-red-700"><ul className="list-disc pl-5">{errors.map((e,i) => <li key={i}>{e}</li>)}</ul></div>}
    <fieldset disabled={busy || readOnly} className={`min-w-0 space-y-5 ${readOnly ? "[&_button]:hidden [&_input[type=file]]:hidden [&_details]:hidden" : ""}`}>{fields.map(field => <section key={field.name} className="space-y-2 rounded border bg-white p-4" onBlur={() => { if (readOnly) return; const issue=valueIssues([field],values); if (issue.length) setErrors(issue.map(i => i.message)); }}><label htmlFor={`field-${field.name}`} className="block font-medium text-[#21409A]">{field.label}{field.required ? " *" : ""}{!readOnly && sourceLabel(field) && <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-xs font-normal text-teal-700">Tự điền: {sourceLabel(field)}</span>}{!readOnly && field.compute && <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-normal text-indigo-700">{field.compute.op === "pick" ? "Lấy mức đã chọn" : "Tự cộng"}</span>}{!readOnly && field.max != null && !field.compute && field.type === "number" && <span className="ml-2 text-xs font-normal text-slate-500">({field.min === field.max ? `nhập ${field.max} nếu đạt mức này` : `tối đa ${field.max}`})</span>}</label>{field.type === "table" ? <TableInput readOnly={readOnly} field={field} value={values[field.name]} path={`field-${field.name}`} onChange={v => change(field.name,v)} /> : <ValueInput field={field} value={values[field.name]} path={`field-${field.name}`} prefill={prefill} onChange={v => change(field.name,v)} />}</section>)}{!readOnly && <div className="flex flex-wrap gap-2">{!fields.some(f => f.source || f.columns?.some(c => c.source)) && <Button type="button" variant="outline" onClick={fillSample}>Điền dữ liệu mẫu</Button>}{onPreview && <Button type="button" variant="outline" disabled={previewing} onClick={(event) => { if (event.currentTarget.form?.querySelector("[data-file-uploading]")) { setErrors(["Vui lòng chờ tệp tải lên hoàn tất."]); return; } onPreview(values); }}>{previewing ? "Đang dựng bản xem trước…" : "Xem trước bản Word"}</Button>}<Button type="submit" className="bg-[#21409A] text-white">{busy ? "Đang xử lý…" : submitLabel}</Button></div>}</fieldset>
  </form>;
}
