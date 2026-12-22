import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Lock } from "lucide-react";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prefillValues, sourceLabel, type PrefillContext } from "@/features/templateEditorV3/sources";
import { computeValues } from "../computed";
/** Dòng lấy từ một danh sách (sáng kiến của đợt, danh sách hệ thống như người có chức danh): không thêm / bớt dòng bằng tay. */
const listSource = (field: FieldSchema) =>
  field.source?.kind === "innovations" ||
  field.source?.kind === "authors" ||
  (field.source?.kind === "system" && !!field.columns);
/** Cột tác giả không có dữ liệu trong hệ thống (ngày sinh, chức danh, tỉ lệ đóng góp…): người điền tự nhập. */
const emptyAuthorCell = (field: FieldSchema, value: unknown) =>
  field.source?.kind === "author" && (value == null || value === "");
import type { FieldSchema } from "@/services/formTemplate.types";
import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import type { MarkerFormValues } from "../markerFormValidation";
import { formatVietnameseDecimal, isRecord, markerFormSchema, valueIssues } from "../markerFormValidation";
import { sampleSignature, sampleValues } from "../markerSampleValues";
import { exportTableFile, readTableFile } from "../markerTableSpreadsheet";
import { FileAttachmentInput } from "./FileAttachmentInput";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

/** Nút "Điền dữ liệu mẫu" là công cụ thử: tắt trên bản product (không đặt VITE_DEMO_MODE). */
const SAMPLE_ENABLED = import.meta.env.DEV || import.meta.env.VITE_DEMO_MODE === "true";

const inputClass =
  "w-full rounded border border-slate-300 bg-white p-2 text-slate-900 disabled:opacity-100 disabled:cursor-default focus:outline-2 focus:outline-[#21409A]";
/** Giao diện mới (form EES, `sectioned`): ô nhập của components/ui. Form Sáng kiến giữ giao diện cũ. */
const Modern = createContext(false);
// ô khoá (tự điền) vẫn đọc rõ: nền xám thay vì mờ; ô sai viền đỏ
const modernFix =
  "disabled:opacity-100 disabled:cursor-default disabled:text-slate-700 aria-[invalid=true]:border-red-500";
const modernSelect =
  "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:border-[#21409A] focus-visible:ring-1 focus-visible:ring-[#21409A] disabled:bg-slate-50 disabled:cursor-default aria-[invalid=true]:border-red-500";
/** Ô chiếm cả dòng trong lưới 2 cột; còn lại (chữ ngắn, ngày, số, chọn) nửa dòng. */
const WIDE = new Set(["textarea", "table", "repeat", "file", "image", "signature", "radio"]);
const isWide = (f: FieldSchema) => WIDE.has(f.type) || (f.type === "checkbox" && !!f.options);
interface ImageInputProps {
  id: string;
  value: unknown;
  drawing: boolean;
  onChange: (value: unknown) => void;
}
function ImageInput({ id, value, drawing, onChange }: ImageInputProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pen = useRef(false);
  const [error, setError] = useState("");
  const upload = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type) || file.size > 4 * 1024 * 1024) {
      setError("Chọn ảnh PNG/JPEG không quá 4 MB.");
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.onerror = () => setError("Không đọc được ảnh.");
    reader.readAsDataURL(file);
  };
  return (
    <div className="space-y-2">
      <input id={id} type="file" accept="image/png,image/jpeg" onChange={(e) => upload(e.target.files?.[0])} />
      {typeof value === "string" && value && (
        <img alt="Ảnh đã chọn" src={value} className="max-h-40 max-w-full border bg-white object-contain" />
      )}
      {drawing && (
        <details>
          <summary>Vẽ chữ ký</summary>
          <canvas
            ref={canvas}
            width={600}
            height={200}
            aria-label="Vùng vẽ chữ ký"
            className="mt-2 h-40 w-full max-w-xl touch-none rounded border bg-white"
            onPointerDown={(e) => {
              const context = canvas.current!.getContext("2d")!;
              const rect = e.currentTarget.getBoundingClientRect();
              context.beginPath();
              context.moveTo(
                ((e.clientX - rect.left) * 600) / rect.width,
                ((e.clientY - rect.top) * 200) / rect.height,
              );
              context.strokeStyle = "#111";
              context.lineWidth = 3;
              context.lineCap = "round";
              pen.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!pen.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const context = canvas.current!.getContext("2d")!;
              context.lineTo(
                ((e.clientX - rect.left) * 600) / rect.width,
                ((e.clientY - rect.top) * 200) / rect.height,
              );
              context.stroke();
            }}
            onPointerUp={() => {
              if (pen.current) onChange(canvas.current!.toDataURL("image/png"));
              pen.current = false;
            }}
            onPointerCancel={() => {
              pen.current = false;
            }}
          />
        </details>
      )}
      {value != null && value !== "" && (
        <button
          type="button"
          className="rounded border px-3 py-1"
          onClick={() => {
            onChange("");
            canvas.current?.getContext("2d")?.clearRect(0, 0, 600, 200);
          }}
        >
          Xóa ảnh/chữ ký
        </button>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
interface FieldProps {
  field: FieldSchema;
  value: unknown;
  path: string;
  onChange: (value: unknown) => void;
  prefill?: PrefillContext;
  readOnly?: boolean;
  invalid?: boolean;
}
function ValueInput({ field, value, path, onChange, prefill, invalid }: FieldProps) {
  const modern = useContext(Modern);
  const TextBox = modern ? Input : "input",
    TextArea = modern ? Textarea : "textarea";
  const boxClass = modern ? modernFix : inputClass;
  const ariaInvalid = invalid || undefined;
  if (emptyAuthorCell(field, value))
    return (
      <ValueInput
        field={{ ...field, source: undefined }}
        value={value}
        path={path}
        onChange={onChange}
        prefill={prefill}
        invalid={invalid}
      />
    );
  if ((field.source || field.smartType || field.compute) && !listSource(field))
    return (
      <fieldset disabled className="min-w-0" data-source-locked>
        <ValueInput
          field={{ ...field, source: undefined, smartType: undefined, userFieldKey: undefined, compute: undefined }}
          value={field.source?.kind === "score" && typeof value === "number" ? value.toFixed(1) : value}
          path={path}
          onChange={() => {}}
          prefill={prefill}
        />
      </fieldset>
    );
  const text =
    typeof value === "number" && field.source?.kind === "score"
      ? value.toFixed(1)
      : typeof value === "string" || typeof value === "number"
        ? String(value)
        : "";
  if (field.type === "repeat")
    return <RepeatInput field={field} value={value} path={path} onChange={onChange} prefill={prefill} />;
  const hint = field.placeholder && <p className="text-sm text-slate-600">{field.placeholder}</p>;
  if (field.type === "signature" || field.type === "image")
    return (
      <div className="space-y-2">
        {hint}
        <ImageInput id={path} value={value} drawing={field.type === "signature"} onChange={onChange} />
      </div>
    );
  if (field.type === "file")
    return (
      <div className="space-y-2">
        {hint}
        <FileAttachmentInput id={path} value={value} onChange={onChange} />
      </div>
    );
  if (field.type === "textarea")
    return (
      <TextArea
        id={path}
        className={boxClass}
        rows={5}
        placeholder={field.placeholder}
        aria-invalid={ariaInvalid}
        value={text}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  // danh sách dài (vd. 34 tỉnh / thành): ô chọn có gõ để lọc
  if (field.type === "select" && (field.options?.length ?? 0) > 10)
    return (
      <SearchableSelect
        id={path}
        value={text}
        onChange={onChange}
        error={invalid}
        placeholder={field.placeholder || "Chọn…"}
        options={field.options!.map((option) => ({ value: option, label: option }))}
      />
    );
  if (field.type === "select")
    return (
      <select
        id={path}
        className={modern ? modernSelect : inputClass}
        aria-invalid={ariaInvalid}
        value={text}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{field.placeholder || "Chọn…"}</option>
        {field.options?.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  if (field.type === "radio" || (field.type === "checkbox" && field.options))
    return (
      <div className="space-y-2">
        {hint}
        <fieldset className="flex flex-wrap gap-4" aria-label={field.label}>
          {field.options?.map((option) => (
            <label key={option} className="flex items-center gap-2">
              <input
                type={field.type === "radio" ? "radio" : "checkbox"}
                name={path}
                value={option}
                checked={field.type === "radio" ? text === option : Array.isArray(value) && value.includes(option)}
                onChange={(e) =>
                  onChange(
                    field.type === "radio"
                      ? option
                      : e.target.checked
                        ? [...(Array.isArray(value) ? value : []), option]
                        : (Array.isArray(value) ? value : []).filter((v) => v !== option),
                  )
                }
              />
              {option}
            </label>
          ))}
        </fieldset>
      </div>
    );
  if (field.type === "checkbox")
    return (
      <div className="space-y-2">
        {hint}
        <input id={path} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
      </div>
    );
  const type =
    field.type === "date"
      ? "date"
      : field.type === "number" || field.type === "currency"
        ? "number"
        : field.type === "email"
          ? "email"
          : field.type === "tel"
            ? "tel"
            : "text";
  return (
    <div>
      {type === "date" && hint}
      <TextBox
        id={path}
        className={boxClass}
        type={type}
        step="any"
        aria-invalid={ariaInvalid}
        placeholder={field.placeholder}
        inputMode={field.type === "idNumber" ? "numeric" : undefined}
        value={text}
        onChange={(e) => onChange(e.target.value)}
      />
      {field.type === "currency" && text && Number.isFinite(Number(text)) && (
        <p className="mt-1 text-sm text-slate-600">{formatVietnameseDecimal(text)}</p>
      )}
    </div>
  );
}
function RepeatInput({ field, value, path, onChange, prefill }: FieldProps) {
  const items = Array.isArray(value) ? value.filter(isRecord) : [];
  const keys = useRef(new WeakMap<object, number>());
  const nextKey = useRef(0);
  const keyFor = (item: object) => {
    if (!keys.current.has(item)) keys.current.set(item, nextKey.current++);
    return keys.current.get(item)!;
  };
  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <section key={keyFor(item)} className="space-y-4 rounded-md border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-[#21409A]">
              {field.label} {index + 1}
            </h3>
            <Button
              hidden={listSource(field)}
              type="button"
              variant="dangerSoft"
              aria-label={`Xóa mục ${index + 1} của ${field.label}`}
              onClick={() => onChange(items.filter((_, i) => i !== index))}
            >
              Xóa mục
            </Button>
          </div>
          {(field.columns ?? []).map((child) => (
            <div key={child.name} className="space-y-2">
              <label className="block font-medium text-[#21409A]" htmlFor={`${path}.${index}.${child.name}`}>
                {child.label}
                {child.required ? " *" : ""}
              </label>
              <ValueInput
                field={child}
                value={item[child.name]}
                path={`${path}.${index}.${child.name}`}
                prefill={prefill}
                onChange={(next) =>
                  onChange(
                    items.map((row, i) => {
                      if (i !== index) return row;
                      const updated = { ...row, [child.name]: next };
                      keys.current.set(updated, keyFor(row));
                      return updated;
                    }),
                  )
                }
              />
            </div>
          ))}
        </section>
      ))}
      {!listSource(field) && items.length < (field.repeatable === false ? 1 : 100) && (
        <Button
          type="button"
          variant="soft"
          onClick={() => onChange([...items, prefillValues(field.columns ?? [], prefill ?? {})])}
        >
          Thêm mục {field.label}
        </Button>
      )}
    </div>
  );
}

function TableInput({ field, value, path, onChange, readOnly = false }: FieldProps) {
  const [error, setError] = useState("");
  const rows = Array.isArray(value) ? value.filter(isRecord) : [];
  const columns = field.columns ?? [];
  const lockedRows = readOnly || listSource(field);
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <Table className="w-full border-collapse text-sm">
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.name} className="border bg-slate-50 p-2 text-left text-[#21409A]">
                  {c.label}
                </TableHead>
              ))}
              <TableHead className={lockedRows ? "hidden" : "border p-2"}>Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={index}>
                {columns.map((column) => (
                  <TableCell key={column.name} className="min-w-40 border p-2">
                    <label className="sr-only" htmlFor={`${path}.${index}.${column.name}`}>
                      {column.label} dòng {index + 1}
                    </label>
                    <ValueInput
                      field={column}
                      value={row[column.name]}
                      path={`${path}.${index}.${column.name}`}
                      onChange={(next) =>
                        onChange(rows.map((r, i) => (i === index ? { ...r, [column.name]: next } : r)))
                      }
                    />
                  </TableCell>
                ))}
                <TableCell className={lockedRows ? "hidden" : "border p-2"}>
                  <button
                    type="button"
                    aria-label={`Xóa dòng ${index + 1} của ${field.label}`}
                    className="rounded border px-2 py-1"
                    onClick={() => onChange(rows.filter((_, i) => i !== index))}
                  >
                    Xóa
                  </button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className={lockedRows ? "hidden" : "flex flex-wrap items-center gap-3"}>
        <Button type="button" variant="soft" onClick={() => onChange([...rows, {}])}>
          Thêm dòng {field.label}
        </Button>
        <Button type="button" variant="soft" onClick={() => void exportTableFile(field, rows)}>
          Xuất Excel {field.label}
        </Button>
        <label className="cursor-pointer rounded border px-3 py-2">
          Nhập Excel
          <input
            className="sr-only"
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setError("");
              void readTableFile(field, file)
                .then(onChange)
                .catch((e) => setError(getErrorMessage(e, COMMON_UI_MESSAGES.excelReadFailed)));
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
/** Các mục theo thứ tự ô đầu tiên của mục; ô chưa gán mục gom vào "Thông tin khác" ở cuối. */
function groupBySection(fields: FieldSchema[]) {
  const groups = new Map<string, FieldSchema[]>();
  for (const f of fields) {
    const key = f.section?.trim() ?? "";
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const rest = groups.get("");
  groups.delete("");
  return [
    ...[...groups].map(([title, list]) => ({ title, fields: list })),
    ...(rest ? [{ title: "Thông tin khác", fields: rest }] : []),
  ];
}
/** Lỗi hiện ngay dưới ô nên bỏ tiền tố "Nhãn ô: " của thông báo. */
const stripLabel = (field: FieldSchema, message: string) =>
  message.startsWith(`${field.label}: `) ? message.slice(field.label.length + 2) : message;

interface Props {
  fields: FieldSchema[];
  initialValues?: MarkerFormValues;
  onChange?: (values: MarkerFormValues) => void;
  onSubmit?: (values: MarkerFormValues) => Promise<void>;
  readOnly?: boolean;
  onPreview?: (values: MarkerFormValues) => void;
  previewing?: boolean;
  prefill?: PrefillContext;
  submitLabel?: string;
  /** Giao diện mới (form EES): thẻ theo mục, lưới 2 cột, lỗi dưới từng ô. Không bật = giao diện cũ (Sáng kiến). */
  sectioned?: boolean;
  /** "Điền dữ liệu mẫu" also for templates with data sources (fills empty fields only) */
  sampleButton?: boolean;
}
/** Form nhập giá trị theo schema trường (kể cả bảng, nhóm lặp, file, chữ ký) có kiểm tra bằng zod. */
export function MarkerTemplateForm({
  fields,
  initialValues = {},
  onChange,
  onSubmit,
  onPreview,
  previewing,
  prefill,
  readOnly = false,
  submitLabel = "Tạo & tải Word",
  sectioned = false,
  sampleButton = false,
}: Props) {
  /** "Điền dữ liệu mẫu" (chỉ điền ô trống): chỉ khi dev hoặc build có VITE_DEMO_MODE=true; khi đó luôn có nếu được bật, không thì chỉ với mẫu không có nguồn dữ liệu */
  const canSample =
    SAMPLE_ENABLED && (sampleButton || !fields.some((f) => f.source || f.columns?.some((c) => c.source)));
  // "Trường thông minh": empty fields start from the user's profile, the innovation, today's date or school year.
  const [values, setValues] = useState<MarkerFormValues>(() =>
    readOnly ? initialValues : computeValues(fields, prefillValues(fields, prefill ?? {}, initialValues)).values,
  );
  const user = prefill?.user,
    innovation = prefill?.innovation;
  // hồ sơ / sáng kiến thường tới sau lần render đầu: khi tới thì điền vào những ô còn trống
  const [prefilledFrom, setPrefilledFrom] = useState({ user, innovation });
  if (!readOnly && (prefilledFrom.user !== user || prefilledFrom.innovation !== innovation)) {
    setPrefilledFrom({ user, innovation });
    setValues((current) => prefillValues(fields, { user, innovation }, current));
  }
  const [errors, setErrors] = useState<string[]>([]);
  const errorBox = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  // ô tự tính (tổng điểm, mức đã chọn) cập nhật ngay khi nhập
  const change = (name: string, value: unknown) => {
    if (readOnly) return;
    const next = computeValues(fields, { ...values, [name]: value }).values;
    setValues(next);
    onChange?.(next);
  };
  const fillSample = () => {
    const next = sampleValues(fields, values, sampleSignature());
    setValues(next);
    onChange?.(next);
    setErrors([]);
    setFieldErrors({});
  };
  // giao diện mới: lỗi của từng ô (tên ô → thông báo); lỗi không gắn với ô nào vẫn hiện ở đầu form
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const uid = useId();
  const fail = (issues: readonly { path: readonly PropertyKey[]; message: string }[]) => {
    // biểu mẫu một cột: danh sách lỗi ở đầu form — đưa nó vào tầm nhìn (người nộp thường đang ở cuối trang)
    if (!sectioned) {
      setErrors(issues.map((i) => i.message));
      requestAnimationFrame(() => {
        errorBox.current?.scrollIntoView({ block: "center", behavior: "smooth" });
        errorBox.current?.focus({ preventScroll: true });
      });
      return;
    }
    const byField: Record<string, string> = {},
      general: string[] = [];
    for (const i of issues) {
      const name = String(i.path[0] ?? "");
      if (!fields.some((f) => f.name === name)) general.push(i.message);
      else if (!(name in byField)) byField[name] = i.message;
    }
    setFieldErrors(byField);
    setErrors(general);
  };
  const blurCheck = (field: FieldSchema) => {
    if (readOnly) return;
    const issue = valueIssues([field], values);
    if (!sectioned) {
      if (issue.length) setErrors(issue.map((i) => i.message));
      return;
    }
    setFieldErrors((current) => {
      const next = { ...current };
      if (issue.length) next[field.name] = issue[0].message;
      else delete next[field.name];
      return next;
    });
  };
  const fieldBoxId = (name: string) => `${uid}-f-${name}`;
  const jumpToFirstError = () => {
    const first = fields.find((f) => fieldErrors[f.name]);
    const box = first && document.getElementById(fieldBoxId(first.name));
    box?.scrollIntoView({ block: "center", behavior: "smooth" });
    box?.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select")?.focus({ preventScroll: true });
  };
  const waitUpload = (form: HTMLFormElement | null | undefined) => {
    if (!form?.querySelector("[data-file-uploading]")) return false;
    setErrors(["Vui lòng chờ tệp tải lên hoàn tất."]);
    return true;
  };
  const input = (field: FieldSchema, invalid?: boolean) =>
    field.type === "table" ? (
      <TableInput
        readOnly={readOnly}
        field={field}
        value={values[field.name]}
        path={`field-${field.name}`}
        onChange={(v) => change(field.name, v)}
      />
    ) : (
      <ValueInput
        field={field}
        value={values[field.name]}
        path={`field-${field.name}`}
        prefill={prefill}
        invalid={invalid}
        onChange={(v) => change(field.name, v)}
      />
    );
  const maxHint = (field: FieldSchema) =>
    !readOnly &&
    field.max != null &&
    !field.compute &&
    field.type === "number" && (
      <span className="ml-2 text-xs font-normal text-slate-500">
        ({field.min === field.max ? `nhập ${field.max} nếu đạt mức này` : `tối đa ${field.max}`})
      </span>
    );
  const actions = (showSample: boolean) => (
    <>
      {showSample && canSample && (
        <Button type="button" variant="soft" onClick={fillSample}>
          Điền dữ liệu mẫu
        </Button>
      )}
      {onPreview && (
        <Button
          type="button"
          variant="soft"
          disabled={previewing}
          onClick={(event) => {
            if (waitUpload(event.currentTarget.form)) return;
            onPreview(values);
          }}
        >
          {previewing ? "Đang dựng bản xem trước…" : "Xem trước bản Word"}
        </Button>
      )}
      <Button type="submit" className="bg-[#21409A] text-white">
        {busy ? "Đang xử lý…" : submitLabel}
      </Button>
    </>
  );
  const onFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (readOnly || !onSubmit) return;
    if (waitUpload(e.currentTarget)) return;
    const parsed = markerFormSchema(fields).safeParse(values);
    if (!parsed.success) {
      fail(parsed.error.issues);
      return;
    }
    setErrors([]);
    setFieldErrors({});
    setBusy(true);
    void onSubmit(parsed.data)
      .catch((e) => setErrors([getErrorMessage(e, COMMON_UI_MESSAGES.documentGenerateFailed)]))
      .finally(() => setBusy(false));
  };
  const generalErrors = errors.length > 0 && (
    <div ref={errorBox} role="alert" tabIndex={-1} className="rounded border border-red-300 p-3 text-red-700">
      <ul className="list-disc pl-5">
        {errors.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </div>
  );
  const lockedOnRead = readOnly ? "[&_button]:hidden [&_input[type=file]]:hidden [&_details]:hidden" : "";

  if (sectioned) {
    const groups = fields.some((f) => f.section?.trim()) ? groupBySection(fields) : null;
    const errorCount = Object.keys(fieldErrors).length;
    const modernField = (field: FieldSchema) => {
      const error = fieldErrors[field.name];
      const note = readOnly
        ? ""
        : sourceLabel(field)
          ? `Tự điền: ${sourceLabel(field)}`
          : field.compute
            ? field.compute.op === "pick"
              ? "Lấy mức đã chọn"
              : "Tự cộng"
            : "";
      return (
        <div
          key={field.name}
          id={fieldBoxId(field.name)}
          className={`min-w-0 space-y-1.5 ${isWide(field) ? "md:col-span-2" : ""}`}
          onBlur={() => blurCheck(field)}
        >
          <Label htmlFor={`field-${field.name}`} className="leading-snug text-slate-700">
            {field.label}
            {field.required && (
              <span className="text-red-600" aria-hidden="true">
                {" "}
                *
              </span>
            )}
            {maxHint(field)}
          </Label>
          {input(field, !!error)}
          {note && (
            <p className="flex items-center gap-1 text-xs text-slate-500">
              <Lock className="size-3 shrink-0" aria-hidden="true" />
              {note}
            </p>
          )}
          {error && <p className="text-xs text-red-600">{stripLabel(field, error)}</p>}
        </div>
      );
    };
    const grid = (list: FieldSchema[]) => (
      <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">{list.map(modernField)}</div>
    );
    const sectionId = (i: number) => `${uid}-s-${i}`;
    const toc: ReactNode = groups && groups.length >= 3 && (
      <nav aria-label="Mục lục" className="hidden xl:block">
        <div className="sticky top-4 space-y-1 border-l border-slate-200 pl-3 text-sm">
          {groups.map((g, i) => (
            <button
              key={g.title}
              type="button"
              className="block w-full truncate text-left text-slate-600 hover:text-[#21409A]"
              title={g.title}
              onClick={() =>
                document.getElementById(sectionId(i))?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            >
              {g.title}
            </button>
          ))}
        </div>
      </nav>
    );
    return (
      <Modern.Provider value={true}>
        <form noValidate className="space-y-4" onSubmit={onFormSubmit}>
          {generalErrors}
          {errorCount > 0 && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
            >
              Còn {errorCount} ô cần sửa.
              <button type="button" className="font-medium underline underline-offset-2" onClick={jumpToFirstError}>
                Đến ô đầu tiên
              </button>
            </div>
          )}
          <fieldset disabled={busy || readOnly} className={`min-w-0 ${lockedOnRead}`}>
            <div className={toc ? "xl:grid xl:grid-cols-[minmax(0,1fr)_12rem] xl:gap-6" : ""}>
              <div className="min-w-0 space-y-4">
                {groups
                  ? groups.map((g, i) => (
                      <section
                        key={g.title}
                        id={sectionId(i)}
                        aria-label={g.title}
                        className="scroll-mt-4 rounded-xl border border-slate-200 bg-white"
                      >
                        <h3 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-[#21409A]">
                          {g.title}
                        </h3>
                        <div className="p-4">{grid(g.fields)}</div>
                      </section>
                    ))
                  : grid(fields)}
              </div>
              {toc}
            </div>
            {!readOnly && (
              <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-white/95 py-3 backdrop-blur">
                {/* dữ liệu mẫu chỉ để thử khi phát triển */}
                {actions(import.meta.env.DEV || sampleButton)}
              </div>
            )}
          </fieldset>
        </form>
      </Modern.Provider>
    );
  }

  return (
    <form noValidate className="space-y-5" onSubmit={onFormSubmit}>
      {generalErrors}
      <fieldset disabled={busy || readOnly} className={`min-w-0 space-y-5 ${lockedOnRead}`}>
        {fields.map((field) => (
          <section
            key={field.name}
            className="space-y-2 rounded border bg-white p-4"
            onBlur={() => {
              if (readOnly) return;
              const issue = valueIssues([field], values);
              if (issue.length) setErrors(issue.map((i) => i.message));
            }}
          >
            <label htmlFor={`field-${field.name}`} className="block font-medium text-[#21409A]">
              {field.label}
              {field.required ? " *" : ""}
              {!readOnly && sourceLabel(field) && (
                <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-xs font-normal text-teal-700">
                  Tự điền: {sourceLabel(field)}
                </span>
              )}
              {!readOnly && field.compute && (
                <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-normal text-indigo-700">
                  {field.compute.op === "pick" ? "Lấy mức đã chọn" : "Tự cộng"}
                </span>
              )}
              {!readOnly && field.max != null && !field.compute && field.type === "number" && (
                <span className="ml-2 text-xs font-normal text-slate-500">
                  ({field.min === field.max ? `nhập ${field.max} nếu đạt mức này` : `tối đa ${field.max}`})
                </span>
              )}
            </label>
            {field.type === "table" ? (
              <TableInput
                readOnly={readOnly}
                field={field}
                value={values[field.name]}
                path={`field-${field.name}`}
                onChange={(v) => change(field.name, v)}
              />
            ) : (
              <ValueInput
                field={field}
                value={values[field.name]}
                path={`field-${field.name}`}
                prefill={prefill}
                onChange={(v) => change(field.name, v)}
              />
            )}
          </section>
        ))}
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            {canSample && (
              <Button type="button" variant="soft" onClick={fillSample}>
                Điền dữ liệu mẫu
              </Button>
            )}
            {onPreview && (
              <Button
                type="button"
                variant="outline"
                disabled={previewing}
                onClick={(event) => {
                  if (event.currentTarget.form?.querySelector("[data-file-uploading]")) {
                    setErrors(["Vui lòng chờ tệp tải lên hoàn tất."]);
                    return;
                  }
                  onPreview(values);
                }}
              >
                {previewing ? "Đang dựng bản xem trước…" : "Xem trước bản Word"}
              </Button>
            )}
            <Button type="submit" className="bg-[#21409A] text-white">
              {busy ? "Đang xử lý…" : submitLabel}
            </Button>
          </div>
        )}
      </fieldset>
    </form>
  );
}
