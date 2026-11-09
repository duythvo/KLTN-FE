/**
 * Right-hand column of the v3 template editor (same workflow as the v1 "Danh sách thuộc tính" panel):
 *   1. "Chỉnh sửa biến" — the selected variable: a swept text becomes a variable at once and opens here;
 *      it is also opened by clicking its badge in the page or the list
 *   2. "Quét ô lựa chọn" — while the sweep mode adds ☐ options
 *   3. the list of variables, searchable and filterable by group
 */
import { useMemo, useState, type ReactNode } from "react";
import {
  CalendarDays, Copy, Hand, List, LocateFixed, PanelRightClose, PanelRightOpen, Pencil, Search, Sparkles, SquareCheck, Table2, Trash2, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FieldSchema, MarkerFieldType, V3TextWrap, V3WrapType } from "@/services/formTemplate.types";
import { fieldBadge, TEXT_WRAP_OPTIONS, WRAP_OPTIONS } from "./panelOptions";
import { WrapPicker } from "./WrapPicker";
import { MarkerFieldConfiguration } from "@/features/formTemplates/components/MarkerFieldConfiguration";
import type { PlacedImage, PlacedVariable } from "./adapter";
import type { V3TableAnalysis } from "./api";
import { COLUMN_TYPES, isChoiceType, isPictureType, TEXT_TYPES, TYPE_LABELS } from "./fields";
import { INNOVATION_KEYS, SOURCE_LABELS, sourceLabel, typeForSource, USER_KEYS, type SmartType } from "./sources";

const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:outline-2 focus:outline-[#21409A]";
const label = "block text-xs font-medium text-slate-700";

const PX_PER_PT = 96 / 72;

function Card({ title, icon, tone = "slate", onClose, children, ...rest }: {
  title: ReactNode; icon: ReactNode; tone?: "slate" | "blue" | "amber"; onClose?: () => void; children: ReactNode; [data: `data-${string}`]: unknown;
}) {
  const border = { slate: "border-slate-200", blue: "border-[#21409A]/40 ring-1 ring-[#21409A]/20", amber: "border-amber-300 ring-1 ring-amber-200" }[tone];
  return (
    <section className={`rounded-xl border bg-white shadow-sm ${border}`} {...rest}>
      <header className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 text-sm font-semibold text-slate-800">
        {icon}<span className="min-w-0 flex-1 truncate">{title}</span>
        {onClose && <button type="button" onClick={onClose} aria-label="Đóng" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="size-4" /></button>}
      </header>
      <div className="space-y-3 p-3">{children}</div>
    </section>
  );
}

// ==================================================================== type + data source

/**
 * "Loại field" grouped like v1 (Trường cơ bản / Trường thông minh) plus the attribute picker of a smart source.
 * Choosing a source fixes the type it needs (current date → date, user e-mail → email…).
 */
export function TypeSourceFields({ field, onChange, types = TEXT_TYPES, pictures = false }: {
  field: FieldSchema; onChange: (patch: Partial<FieldSchema>) => void; types?: MarkerFieldType[];
  /** offer "Chữ ký" / "Hình ảnh": the variable is replaced by a frame at the same place */
  pictures?: boolean;
}) {
  const value = field.smartType ? `smart:${field.smartType}` : field.type;
  const pick = (v: string) => {
    if (!v.startsWith("smart:")) return onChange({ type: v as MarkerFieldType, smartType: undefined, userFieldKey: undefined });
    const smartType = v.slice(6) as SmartType;
    const userFieldKey = smartType === "user_data" ? USER_KEYS[0].key : smartType === "innovation_data" ? INNOVATION_KEYS[0].key : undefined;
    onChange({ smartType, userFieldKey, type: typeForSource(smartType, userFieldKey, field.type), options: undefined, optionKeys: undefined });
  };
  const keys = field.smartType === "user_data" ? USER_KEYS : field.smartType === "innovation_data" ? INNOVATION_KEYS : null;
  return (
    <>
      <label className={label}>Loại field
        <select aria-label="Loại field" className={input} value={value} onChange={(e) => pick(e.target.value)}>
          <optgroup label="Trường cơ bản (người điền nhập)">
            {types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
          </optgroup>
          {pictures && (
            <optgroup label="Chữ ký / Ảnh (khung kéo thả trên trang)">
              <option value="signature">{TYPE_LABELS.signature}</option>
              <option value="image">{TYPE_LABELS.image}</option>
            </optgroup>
          )}
          <optgroup label="Trường thông minh (tự điền sẵn)">
            {(Object.keys(SOURCE_LABELS) as SmartType[]).map((s) => <option key={s} value={`smart:${s}`}>{SOURCE_LABELS[s]}</option>)}
          </optgroup>
        </select>
      </label>
      {keys && (
        <label className={label}>{field.smartType === "user_data" ? "Lấy thông tin nào của người dùng?" : "Lấy thông tin nào của sáng kiến?"}
          <select aria-label="Thông tin lấy tự động" className={input} value={field.userFieldKey ?? keys[0].key}
            onChange={(e) => onChange({ userFieldKey: e.target.value, type: typeForSource(field.smartType as SmartType, e.target.value, field.type) })}>
            {keys.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
          </select>
        </label>
      )}
      {field.smartType && (
        <p className="rounded-md bg-teal-50 px-2 py-1.5 text-xs text-teal-800">
          <Sparkles className="mr-1 inline size-3.5" />Form điền sẽ tự điền sẵn {sourceLabel(field)?.toLowerCase()}; người điền vẫn sửa được.
        </p>
      )}
    </>
  );
}

// ==================================================================== sweep mode "Ô lựa chọn ☐"

/** While sweeping adds ☐ options: which group the next option goes into. */
export function ChoiceSweepCard({ groups, value, onChange, onClose }: {
  groups: FieldSchema[]; value: string; onChange: (group: string) => void; onClose: () => void;
}) {
  return (
    <Card title="Quét để thêm ô lựa chọn ☐" icon={<SquareCheck className="size-4 text-violet-600" />} tone="amber" onClose={onClose} data-choice-sweep>
      <p className="text-xs text-slate-600">Giữ Ctrl và quét chữ của từng lựa chọn (ví dụ “Nam”, “Nữ”): mỗi lần quét thêm một ô ☐ ngay trước chữ đó.</p>
      <label className={label}>Thêm vào nhóm
        <select aria-label="Nhóm lựa chọn" className={input} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">+ Tạo nhóm mới ở lần quét tiếp theo</option>
          {groups.map((g) => <option key={g.name} value={g.name}>{g.label} [{g.name}] · {(g.options ?? []).length} lựa chọn</option>)}
        </select>
      </label>
    </Card>
  );
}

/** One date / school-year blank found in the document, offered for creation. */
export interface DateCandidate {
  id: string;
  /** the line as written ("TP.HCM, ngày ..... tháng ... năm 2025") */
  context: string;
  kind: "date" | "academicYear";
  /** a printed year ("năm 2025", "Năm học 2024-2025") that becomes a variable too */
  written: boolean;
}

export function DateScanCard({ candidates, busy, onCreate, onClose }: {
  candidates: DateCandidate[]; busy: boolean; onCreate: (ids: string[]) => void; onClose: () => void;
}) {
  const [checked, setChecked] = useState(() => new Set(candidates.map((c) => c.id)));
  const toggle = (id: string) => setChecked((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  return (
    <Card title="Ngày tháng / năm học trong văn bản" icon={<CalendarDays className="size-4 text-[#21409A]" />} tone="blue" onClose={onClose} data-date-scan>
      {candidates.length === 0 ? (
        <p className="text-xs text-slate-600">Không còn dòng “ngày … tháng … năm …” hay “năm học 20… - 20…” nào chưa thành biến.</p>
      ) : (
        <>
          <p className="text-xs text-slate-600">
            Mỗi dòng ngày thành <b>một biến ngày</b>: ô ngày, tháng, năm điền riêng nhưng người dùng chỉ chọn một ngày trên form.
            Năm in sẵn (vd “năm 2025”) cũng được thay để mẫu dùng được các năm sau.
          </p>
          <ul className="max-h-56 space-y-1 overflow-auto">
            {candidates.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 text-xs hover:bg-slate-50">
                  <input type="checkbox" className="mt-0.5" checked={checked.has(c.id)} onChange={() => toggle(c.id)} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-800" title={c.context}>{c.context}</span>
                    <span className="text-slate-500">{c.kind === "date" ? "Biến ngày" : "Biến năm học"}{c.written ? " · thay năm in sẵn" : ""}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <Button size="sm" className="w-full bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={busy || checked.size === 0} onClick={() => onCreate([...checked])}>
            Tạo {checked.size} biến
          </Button>
        </>
      )}
    </Card>
  );
}

// ==================================================================== 2. edit the selected variable

export function FieldEditor({ field, image, occurrences, textWrap, busy, onChange, onRename, onDelete, onDuplicate, onReveal, onWrap, onResize, onTextLayout, onClose }: {
  field: FieldSchema; image?: PlacedImage; occurrences: PlacedVariable[]; textWrap: V3TextWrap; busy: boolean;
  onChange: (patch: Partial<FieldSchema>) => void; onRename: (name: string) => void; onDelete: () => void;
  onDuplicate: () => void; onReveal: (id: string) => void; onWrap: (imageId: string, wrap: V3WrapType) => void;
  onResize: (imageId: string, widthPt: number, heightPt: number) => void; onTextLayout: (wrap: V3TextWrap, widthPt?: number) => void; onClose: () => void;
}) {
  const [name, setName] = useState(field.name);
  const [size, setSize] = useState({ w: Math.round((image?.widthPx ?? 200) / PX_PER_PT), h: Math.round((image?.heightPx ?? 80) / PX_PER_PT) });
  const [boxWidth, setBoxWidth] = useState(150);
  const picture = isPictureType(field.type);
  const textLike = !picture && !isChoiceType(field.type) && field.type !== "table";
  const { tag, cls, Icon } = fieldBadge(field);
  return (
    <Card tone="blue" onClose={onClose} data-field-editor
      icon={<Pencil className="size-4 text-[#21409A]" />}
      title={<span className="flex items-center gap-2">Chỉnh sửa biến<span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}><Icon className="size-3" />{tag}</span></span>}>
      <label className={label}>Nhãn hiển thị trên form
        <input aria-label="Nhãn trên form" className={input} value={field.label} onChange={(e) => onChange({ label: e.target.value })} />
      </label>
      {field.type !== "table" && (
        <label className={label}>Mã biến (trong Word)
          <div className="mt-1 flex gap-1">
            <input className={`${input} mt-0 flex-1 font-mono`} value={name} onChange={(e) => setName(e.target.value.trim())} />
            <Button size="sm" variant="outline" disabled={busy || name === field.name} onClick={() => onRename(name)}>Đổi</Button>
          </div>
        </label>
      )}
      {textLike && <TypeSourceFields field={field} onChange={onChange} pictures />}
      {isChoiceType(field.type) && (
        <label className={label}>Cách chọn
          <select className={input} value={field.type} onChange={(e) => onChange({ type: e.target.value as MarkerFieldType })}>
            <option value="radio">Chỉ chọn một</option>
            <option value="checkbox">Chọn nhiều</option>
          </select>
          <span className="mt-1 block font-normal text-slate-500">Lựa chọn: {(field.options ?? []).join(", ") || "—"}. Quét thêm chữ trong văn bản để thêm lựa chọn.</span>
        </label>
      )}
      {field.type === "select" && (
        <label className={label}>Các lựa chọn (mỗi dòng một mục)
          <textarea className={`${input} h-20`} value={(field.options ?? []).join("\n")}
            onChange={(e) => onChange({ options: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean), optionKeys: undefined })} />
        </label>
      )}
      {field.type !== "table" && (
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input type="checkbox" checked={!!field.required} onChange={(e) => onChange({ required: e.target.checked })} />Bắt buộc nhập
        </label>
      )}

      {field.type === "table" && (
        <div className="space-y-1.5 rounded-lg border border-cyan-200 bg-cyan-50/40 p-2 text-xs">
          <p className="font-semibold text-cyan-900">Các cột của bảng ({field.columns?.length ?? 0}) · người điền thêm được nhiều dòng</p>
          {(field.columns ?? []).map((c, i) => {
            const setColumn = (patch: Partial<FieldSchema>) => onChange({ columns: field.columns!.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={c.name} className="space-y-1 rounded border border-cyan-200 bg-white p-1.5">
                <div className="flex items-center gap-1">
                  <input aria-label={`Nhãn cột ${c.name}`} className="min-w-0 flex-1 rounded border border-slate-300 p-1" value={c.label} onChange={(e) => setColumn({ label: e.target.value })} />
                  <span className="shrink-0 font-mono text-[10px] text-cyan-800">[{c.name}]</span>
                </div>
                <div className="flex items-center gap-1">
                  <select aria-label={`Kiểu cột ${c.name}`} className="min-w-0 flex-1 rounded border border-slate-300 p-1" value={c.type} onChange={(e) => setColumn({ type: e.target.value as MarkerFieldType })}>
                    {COLUMN_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                  </select>
                  <label className="flex shrink-0 items-center gap-1"><input type="checkbox" checked={!!c.required} onChange={(e) => setColumn({ required: e.target.checked })} />Bắt buộc</label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {picture && image && (
        <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/40 p-2 text-xs text-slate-700">
          <div>
            <p className="mb-1 font-medium">Bố cục với chữ</p>
            <WrapPicker<V3WrapType> options={WRAP_OPTIONS} value={image.placement === "inline" ? "Inline" : image.wrap ?? "Square"} onChange={(w) => onWrap(image.imageId, w)} disabled={busy} testId="picture" />
          </div>
          <div className="flex items-end gap-1">
            <label className="flex-1">Rộng (pt)<input type="number" min={20} max={500} className={input} value={size.w} onChange={(e) => setSize({ ...size, w: Number(e.target.value) })} /></label>
            <label className="flex-1">Cao (pt)<input type="number" min={10} max={500} className={input} value={size.h} onChange={(e) => setSize({ ...size, h: Number(e.target.value) })} /></label>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onResize(image.imageId, size.w, size.h)}>Áp dụng</Button>
          </div>
          <p className="text-slate-500">Kéo khung trên trang để đặt vị trí, kéo góc để đổi kích thước. Ảnh người dùng tải lên được co vừa khung.</p>
        </div>
      )}

      {textLike && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700">
          <div>
            <p className="mb-1 font-medium">Bố cục với chữ</p>
            <WrapPicker<V3TextWrap> options={TEXT_WRAP_OPTIONS} value={textWrap} onChange={(w) => onTextLayout(w)} disabled={busy} testId="text" />
          </div>
          {textWrap !== "Inline" && (
            <>
              <div className="flex items-end gap-1">
                <label className="flex-1">Rộng ô (pt)<input type="number" min={20} max={500} className={input} value={boxWidth} onChange={(e) => setBoxWidth(Number(e.target.value))} /></label>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => onTextLayout(textWrap, boxWidth)}>Áp dụng</Button>
              </div>
              <p className="text-slate-500">Kéo khung trên trang để đặt biến ở vị trí bất kỳ. Ô tự cao thêm khi nội dung dài.</p>
            </>
          )}
        </div>
      )}

      {!picture && field.type !== "table" && !isChoiceType(field.type) && (
        <details className="rounded-lg border border-slate-200 p-2 text-xs">
          <summary className="cursor-pointer font-medium text-slate-700">Kiểm tra dữ liệu & định dạng</summary>
          <div className="mt-2"><MarkerFieldConfiguration field={field} onChange={onChange} /></div>
        </details>
      )}

      {field.type !== "table" && (
        <div className="text-xs text-slate-600">
          <p className="mb-1 font-medium">Vị trí trong văn bản ({occurrences.length})</p>
          <div className="flex flex-wrap gap-1">
            {occurrences.map((o, i) => (
              <button key={o.id} type="button" onClick={() => onReveal(o.id)} className="inline-flex items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 hover:bg-slate-100">
                <LocateFixed className="size-3" />{o.option ? o.option : `#${i + 1}`}{o.floating ? " · ô nổi" : ""}
              </button>
            ))}
            {occurrences.length === 0 && <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-700">chưa đặt trong văn bản</span>}
          </div>
        </div>
      )}

      {field.type !== "table" && (
        <p className="flex items-start gap-1.5 rounded-md bg-blue-50 px-2 py-1.5 text-xs text-[#21409A]" data-drag-hint>
          <Hand className="mt-0.5 size-3.5 shrink-0" />
          {picture ? "Kéo khung trên trang để đặt vị trí; kéo góc để đổi kích thước."
            : "Kéo badge trên trang để di chuyển sang chỗ khác trong dòng hoặc ô bảng; giữ Alt khi thả để đặt tự do (ô nổi)."}
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {textLike && (
          <Button size="sm" variant="outline" disabled={busy || occurrences.length === 0} onMouseDown={(e) => e.preventDefault()} onClick={onDuplicate}
            title="Thêm một bản của biến này ngay cạnh nó, rồi kéo tới chỗ khác: khi điền form, mọi bản nhận cùng giá trị"><Copy className="size-4" />Nhân bản</Button>
        )}
        <Button size="sm" variant="outline" className="ml-auto text-rose-700" disabled={busy} onClick={onDelete}><Trash2 className="size-4" />Xoá</Button>
      </div>
    </Card>
  );
}

// ==================================================================== 3. list

type Group = "all" | "text" | "smart" | "choice" | "picture" | "table";
const GROUPS: { value: Group; label: string }[] = [
  { value: "all", label: "Tất cả" }, { value: "text", label: "Văn bản" }, { value: "smart", label: "Thông minh" },
  { value: "choice", label: "Lựa chọn" }, { value: "picture", label: "Chữ ký/Ảnh" }, { value: "table", label: "Bảng" },
];
const groupOf = (f: FieldSchema): Group =>
  f.type === "table" ? "table" : isPictureType(f.type) ? "picture" : isChoiceType(f.type) || f.type === "select" ? "choice" : f.smartType ? "smart" : "text";

export function FieldList({ fields, placed, selected, onSelect, onDelete }: {
  fields: FieldSchema[]; placed: PlacedVariable[]; selected: string | null; onSelect: (name: string) => void; onDelete: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<Group>("all");
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of placed) {
      const key = p.kind === "table" ? p.tableKey ?? "" : p.kind === "column" ? "" : p.key;
      if (key) c[key] = (c[key] ?? 0) + 1;
    }
    return c;
  }, [placed]);
  const q = query.trim().toLowerCase();
  const shown = fields.filter((f) => (group === "all" || groupOf(f) === group) && (!q || f.name.includes(q) || f.label.toLowerCase().includes(q)));
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-2 size-4 text-slate-400" />
        <input aria-label="Tìm biến" placeholder="Tìm theo nhãn hoặc mã biến…" className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-2 text-sm" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-1">
        {GROUPS.map((g) => {
          const n = g.value === "all" ? fields.length : fields.filter((f) => groupOf(f) === g.value).length;
          if (g.value !== "all" && !n) return null;
          return (
            <button key={g.value} type="button" onClick={() => setGroup(g.value)}
              className={`rounded-full border px-2 py-0.5 text-[11px] ${group === g.value ? "border-[#21409A] bg-[#21409A] text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
              {g.label} {n}
            </button>
          );
        })}
      </div>
      {!fields.length && (
        <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
          Giữ Ctrl và quét chuột lên một đoạn chữ trong văn bản (ví dụ "Họ và tên") để tạo biến đầu tiên. Bôi đen không giữ Ctrl là sửa chữ bình thường. Dùng thanh công cụ để chèn ô chữ ký, ô ảnh hoặc quét bảng.
        </p>
      )}
      <ul aria-label="Danh sách biến" className="space-y-1.5">
        {shown.map((f) => {
          const { tag, cls, Icon } = fieldBadge(f);
          const count = counts[f.name] ?? 0;
          const active = selected === f.name;
          return (
            <li key={f.name} className={`group rounded-lg border bg-white p-2 transition ${active ? "border-[#21409A] bg-blue-50/40 ring-1 ring-[#21409A]/30" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}>
              <div className="flex items-start gap-2">
                <span className={`mt-0.5 rounded-md border p-1 ${cls}`}><Icon className="size-3.5" /></span>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onSelect(f.name)}>
                  <span className="block truncate text-sm font-medium text-slate-900" title={f.label}>{f.label}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1">
                    <code className="rounded bg-slate-100 px-1 text-[11px] text-slate-700">[{f.name}]</code>
                    <span className={`rounded border px-1 text-[10px] font-semibold ${cls}`}>{tag}</span>
                    {f.required && <span className="rounded border border-rose-200 bg-rose-50 px-1 text-[10px] text-rose-700">Bắt buộc</span>}
                    {f.type === "table" && <span className="text-[10px] text-slate-500">{f.columns?.length ?? 0} cột</span>}
                    {count > 1 && f.type !== "table" && <span className="text-[10px] text-slate-500">×{count}</span>}
                    {count === 0 && <span className="rounded bg-rose-100 px-1 text-[10px] text-rose-700">chưa đặt</span>}
                  </span>
                </button>
                <div className="flex shrink-0 gap-0.5 opacity-60 group-hover:opacity-100">
                  <button type="button" aria-label={`Sửa biến ${f.name}`} title="Sửa cấu hình" onClick={() => onSelect(f.name)} className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#21409A]"><Pencil className="size-3.5" /></button>
                  <button type="button" aria-label={`Xoá biến ${f.name}`} title="Xoá biến" onClick={() => onDelete(f.name)} className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="size-3.5" /></button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {fields.length > 0 && !shown.length && <p className="text-xs text-slate-500">Không có biến phù hợp.</p>}
    </div>
  );
}

// ==================================================================== tables

export type TableEdits = Record<number, { key: string; columns: { gridStart: number; key: string; label: string }[] }>;

export function TablePanel({ tables, edits, busy, onEdit, onApply, onClose }: {
  tables: V3TableAnalysis[]; edits: TableEdits; busy: boolean; onEdit: (e: TableEdits) => void; onApply: (indexes: number[]) => void; onClose: () => void;
}) {
  const data = tables.filter((t) => t.dataTable);
  const layout = tables.length - data.length;
  return (
    <Card title={`Bảng dữ liệu (${data.length})`} icon={<Table2 className="size-4 text-cyan-700" />} onClose={onClose}>
      {layout > 0 && <p className="text-xs text-slate-500">{layout} bảng không có viền ngoài đầy đủ (quốc hiệu, khối ký…) được bỏ qua.</p>}
      {data.map((t) => {
        const edit = edits[t.index];
        if (!edit) return null;
        const setEdit = (patch: Partial<typeof edit>) => onEdit({ ...edits, [t.index]: { ...edit, ...patch } });
        return (
          <div key={t.index} className="rounded-lg border border-slate-200 p-2">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
              <b>Bảng {t.index + 1}</b>
              <span className="text-slate-500">{t.rowCount} dòng · header {t.headerRows} dòng · {t.columns.length} cột</span>
              {t.scanned && <span className="rounded bg-emerald-100 px-1 text-emerald-700">đã quét</span>}
            </div>
            <label className={label}>Tên bảng
              <input className={`${input} font-mono`} disabled={t.scanned} value={edit.key} onChange={(e) => setEdit({ key: e.target.value.trim() })} />
            </label>
            <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] font-medium text-slate-500"><span>Tiêu đề cột</span><span>Mã biến</span></div>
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
    </Card>
  );
}

// ==================================================================== frame

export function PanelFrame({ count, collapsed, onCollapse, children }: { count: number; collapsed: boolean; onCollapse: () => void; children: ReactNode }) {
  return (
    <aside aria-label="Cấu hình biến" className={`flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 ${collapsed ? "w-12" : ""}`}>
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        {!collapsed && <><List className="size-4 text-[#21409A]" /><h2 className="text-sm font-semibold text-slate-800">Danh sách thuộc tính</h2>
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-[#21409A]">{count}</span></>}
        <button type="button" onClick={onCollapse} aria-label={collapsed ? "Mở cột cấu hình" : "Thu gọn cột cấu hình"} className="ml-auto rounded p-1 text-slate-500 hover:bg-slate-100">
          {collapsed ? <PanelRightOpen className="size-4" /> : <PanelRightClose className="size-4" />}
        </button>
      </div>
      {!collapsed && <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">{children}</div>}
    </aside>
  );
}
