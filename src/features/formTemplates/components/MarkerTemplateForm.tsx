import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import type { FieldSchema } from "@/services/formTemplate.types";
import type { MarkerFormValues } from "../markerFormValidation";
import { formatVietnameseDecimal, isRecord, markerFormSchema, valueIssues } from "../markerFormValidation";
import { spreadsheetRows, tableWorkbook } from "../markerTableSpreadsheet";
import { formTemplateApi } from "../api";
import { sampleSignature, sampleValues } from "../markerSampleValues";
import { prefillValues, sourceLabel, type PrefillContext } from "@/features/templateEditorV3/sources";
import { Button } from "@/components/ui/button";

const inputClass = "w-full rounded border border-slate-300 bg-white p-2 focus:outline-2 focus:outline-[#21409A]";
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
interface FieldProps { field: FieldSchema; value: unknown; path: string; onChange: (value: unknown) => void }
function ValueInput({ field, value, path, onChange }: FieldProps) {
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const text = typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (field.type === "signature" || field.type === "image") return <ImageInput id={path} value={value} drawing={field.type === "signature"} onChange={onChange} />;
  if (field.type === "file") return <div className="space-y-2"><input id={path} type="file" disabled={uploading} onChange={e => { const file=e.target.files?.[0]; if (!file) return; setUploading(true); setError(""); void formTemplateApi.uploadFile(file).then(res => onChange(res.data.result)).catch(() => setError("Không tải được tệp. Vui lòng thử lại.")).finally(() => setUploading(false)); }} />{uploading && <p role="status">Đang tải tệp…</p>}{isRecord(value) && <p>{String(value.fileName ?? "Tệp đã chọn")} <button type="button" onClick={() => onChange("")}>Xóa tệp</button></p>}{error && <p role="alert" className="text-red-700">{error}</p>}</div>;
  if (field.type === "textarea") return <textarea id={path} className={inputClass} rows={5} value={text} onChange={e => onChange(e.target.value)} />;
  if (field.type === "select") return <select id={path} className={inputClass} value={text} onChange={e => onChange(e.target.value)}><option value="">Chọn…</option>{field.options?.map(option => <option key={option} value={option}>{option}</option>)}</select>;
  if (field.type === "radio" || field.type === "checkbox" && field.options) return <fieldset className="flex flex-wrap gap-4" aria-label={field.label}>{field.options?.map(option => <label key={option} className="flex items-center gap-2"><input type={field.type === "radio" ? "radio" : "checkbox"} name={path} value={option} checked={field.type === "radio" ? text === option : Array.isArray(value) && value.includes(option)} onChange={e => onChange(field.type === "radio" ? option : e.target.checked ? [...(Array.isArray(value) ? value : []), option] : (Array.isArray(value) ? value : []).filter(v => v !== option))} />{option}</label>)}</fieldset>;
  if (field.type === "checkbox") return <input id={path} type="checkbox" checked={value === true} onChange={e => onChange(e.target.checked)} />;
  const type = field.type === "date" ? "date" : field.type === "number" || field.type === "currency" ? "number" : field.type === "email" ? "email" : field.type === "tel" ? "tel" : "text";
  return <div><input id={path} className={inputClass} type={type} step="any" inputMode={field.type === "idNumber" ? "numeric" : undefined} value={text} onChange={e => onChange(e.target.value)} />{field.type === "currency" && text && Number.isFinite(Number(text)) && <p className="mt-1 text-sm text-slate-600">{formatVietnameseDecimal(text)}</p>}</div>;
}
function TableInput({ field, value, path, onChange }: FieldProps) {
  const [error, setError] = useState("");
  const rows = Array.isArray(value) ? value.filter(isRecord) : [];
  const columns = field.columns ?? [];
  return <div className="space-y-3">
    <div className="overflow-x-auto"><table className="w-full border-collapse text-sm"><thead><tr>{columns.map(c => <th key={c.name} className="border bg-slate-50 p-2 text-left">{c.label}</th>)}<th className="border p-2">Thao tác</th></tr></thead><tbody>{rows.map((row,index) => <tr key={index}>{columns.map(column => <td key={column.name} className="min-w-40 border p-2"><label className="sr-only" htmlFor={`${path}.${index}.${column.name}`}>{column.label} dòng {index+1}</label><ValueInput field={column} value={row[column.name]} path={`${path}.${index}.${column.name}`} onChange={next => onChange(rows.map((r,i) => i === index ? {...r,[column.name]:next} : r))} /></td>)}<td className="border p-2"><button type="button" aria-label={`Xóa dòng ${index+1} của ${field.label}`} className="rounded border px-2 py-1" onClick={() => onChange(rows.filter((_,i) => i !== index))}>Xóa</button></td></tr>)}</tbody></table></div>
    <div className="flex flex-wrap items-center gap-3"><Button type="button" variant="outline" onClick={() => onChange([...rows,{}])}>Thêm dòng {field.label}</Button><Button type="button" variant="outline" onClick={() => XLSX.writeFile(tableWorkbook(field,rows), `${field.name}.xlsx`)}>Xuất Excel {field.label}</Button><label className="cursor-pointer rounded border px-3 py-2">Nhập Excel<input className="sr-only" type="file" accept=".xlsx,.xls" onChange={e => { const file=e.target.files?.[0]; if (!file) return; setError(""); void file.arrayBuffer().then(buffer => { const book=XLSX.read(buffer,{type:"array",cellDates:true}); const sheet=book.Sheets[book.SheetNames[0]]; onChange(spreadsheetRows(field,XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:""}))); }).catch(e => setError(e instanceof Error ? e.message : "Không đọc được Excel.")); e.target.value=""; }} /></label></div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </div>;
}
interface Props { fields: FieldSchema[]; initialValues?: MarkerFormValues; onChange?: (values: MarkerFormValues) => void; onSubmit: (values: MarkerFormValues) => Promise<void>; onPreview?: (values: MarkerFormValues) => void; previewing?: boolean; prefill?: PrefillContext }
export function MarkerTemplateForm({ fields, initialValues = {}, onChange, onSubmit, onPreview, previewing, prefill }: Props) {
  // "Trường thông minh": empty fields start from the user's profile, the innovation, today's date or school year.
  const [values,setValues] = useState<MarkerFormValues>(() => prefillValues(fields, prefill ?? {}, initialValues));
  const user = prefill?.user, innovation = prefill?.innovation;
  // the profile / innovation usually arrive after the first render: fill what is still empty when they do
  const [prefilledFrom, setPrefilledFrom] = useState({ user, innovation });
  if (prefilledFrom.user !== user || prefilledFrom.innovation !== innovation) {
    setPrefilledFrom({ user, innovation });
    setValues(current => prefillValues(fields, { user, innovation }, current));
  }
  const [errors,setErrors] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const change = (name: string, value: unknown) => { const next={...values,[name]:value}; setValues(next); onChange?.(next); };
  const fillSample = () => { const next=sampleValues(fields,values,sampleSignature()); setValues(next); onChange?.(next); setErrors([]); };
  return <form noValidate className="space-y-5" onSubmit={e => { e.preventDefault(); const parsed=markerFormSchema(fields).safeParse(values); if (!parsed.success) { setErrors(parsed.error.issues.map(i => i.message)); return; } setErrors([]); setBusy(true); void onSubmit(parsed.data).catch(e => setErrors([e instanceof Error ? e.message : "Không tạo được tài liệu."])).finally(() => setBusy(false)); }}>
    {errors.length > 0 && <div role="alert" tabIndex={-1} className="rounded border border-red-300 p-3 text-red-700"><ul className="list-disc pl-5">{errors.map((e,i) => <li key={i}>{e}</li>)}</ul></div>}
    <fieldset disabled={busy} className="min-w-0 space-y-5">{fields.map(field => <section key={field.name} className="space-y-2 rounded border bg-white p-4" onBlur={() => { const issue=valueIssues([field],values); if (issue.length) setErrors(issue.map(i => i.message)); }}><label htmlFor={`field-${field.name}`} className="block font-medium">{field.label}{field.required ? " *" : ""}{sourceLabel(field) && <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-xs font-normal text-teal-700">Tự điền: {sourceLabel(field)}</span>}</label>{field.type === "table" ? <TableInput field={field} value={values[field.name]} path={`field-${field.name}`} onChange={v => change(field.name,v)} /> : <ValueInput field={field} value={values[field.name]} path={`field-${field.name}`} onChange={v => change(field.name,v)} />}</section>)}<div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={fillSample}>Điền dữ liệu mẫu</Button>{onPreview && <Button type="button" variant="outline" disabled={previewing} onClick={() => onPreview(values)}>{previewing ? "Đang dựng bản xem trước…" : "Xem trước bản Word"}</Button>}<Button type="submit" className="bg-[#21409A] text-white">{busy ? "Đang tạo tài liệu…" : "Tạo & tải Word"}</Button></div></fieldset>
  </form>;
}
