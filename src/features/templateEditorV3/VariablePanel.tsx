import { TableScanPreview } from "./TableScanPreview";
import { resizeTableEdit, tableEditError, type TableEdits } from "./tableScan";
import { SourceConfiguration } from "./SourceConfiguration";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
/**
 * Cột bên phải của trình soạn biểu mẫu v3 (cùng quy trình với panel "Danh sách thuộc tính" của v1):
 *   1. "Chỉnh sửa biến" — biến đang chọn: chữ vừa quét thành biến ngay và mở ở đây;
 *      bấm vào badge trên trang hoặc trong danh sách cũng mở
 *   2. "Quét ô lựa chọn" — trong lúc chế độ quét thêm các lựa chọn ☐
 *   3. danh sách biến, tìm kiếm và lọc theo nhóm được
 */
import { Button } from "@/components/ui/button";
import {
  FieldPlaceholderInput,
  MarkerFieldConfiguration,
} from "@/features/formTemplates/components/MarkerFieldConfiguration";
import {
  ADMINISTRATIVE_DATE_FORMAT,
  ADMINISTRATIVE_DATE_LABEL,
  ADMINISTRATIVE_DATE_TYPE,
  dateTypeValue,
} from "@/features/formTemplates/dateFormats";
import type { FieldSchema, MarkerFieldType, V3TextWrap, V3WrapType } from "@/services/formTemplate.types";
import {
  CalendarDays,
  Copy,
  Hand,
  Layers,
  List,
  LocateFixed,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  SquareCheck,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import type { PlacedImage, PlacedVariable } from "./adapter";
import type { V3TableAnalysis } from "./api";
import { COLUMN_TYPES, isChoiceType, isPictureType, isUnitSignature, TEXT_TYPES, TYPE_LABELS } from "./fields";
import { fieldBadge, TEXT_WRAP_OPTIONS, WRAP_OPTIONS } from "./panelOptions";
import { INNOVATION_KEYS, typeForSource, USER_KEYS, type SmartType } from "./sources";
import { WrapPicker } from "./WrapPicker";
import { TableColumnsEditor } from "./TableColumnsEditor";

const input =
  "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:outline-2 focus:outline-[#21409A]";
const label = "block text-xs font-medium text-slate-700";

const PX_PER_PT = 96 / 72;

function Card({
  title,
  icon,
  tone = "slate",
  field,
  onClose,
  children,
  ...rest
}: {
  title: ReactNode;
  icon: ReactNode;
  tone?: "slate" | "blue" | "amber";
  field?: FieldSchema;
  onClose?: () => void;
  children: ReactNode;
  [data: `data-${string}`]: unknown;
}) {
  const border = {
    slate: "border-slate-200",
    blue: "border-[#21409A]/40 ring-1 ring-[#21409A]/20",
    amber: "border-amber-300 ring-1 ring-amber-200",
  }[tone];
  return (
    <section className={`overflow-hidden rounded-xl border bg-white ${field ? "border-slate-200" : border}`} {...rest}>
      <header
        className={`flex items-center gap-2 border-b px-3 py-2 text-sm font-semibold ${field ? fieldBadge(field).cls : "border-slate-100 text-slate-800"}`}
      >
        {icon}
        <span className="min-w-0 flex-1">{title}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-current hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21409A]"
          >
            <X className="size-4" />
          </button>
        )}
      </header>
      <div className="space-y-3 p-3">{children}</div>
    </section>
  );
}

// ==================================================================== kiểu + nguồn dữ liệu

/**
 * "Loại field" chia nhóm như v1 (Trường cơ bản / Trường thông minh) kèm ô chọn thuộc tính của nguồn thông minh.
 * Chọn nguồn thì cố định kiểu nó cần (ngày hiện tại → ngày, e-mail người dùng → email…).
 */
export function TypeSourceFields({
  field,
  onChange,
  types = TEXT_TYPES,
  pictures = false,
  ariaLabel = "Loại field",
  authorTable,
}: {
  field: FieldSchema;
  onChange: (patch: Partial<FieldSchema>) => void;
  types?: MarkerFieldType[];
  ariaLabel?: string;
  /** cột của bảng: true = dòng là tác giả của sáng kiến (dùng được "Thông tin tác giả của dòng"),
   *  false = hiện mờ kèm gợi ý (chọn nguồn bảng trước), undefined = không phải cột bảng */
  authorTable?: boolean;
  /** offer "Chữ ký" / "Hình ảnh": the variable is replaced by a frame at the same place */
  pictures?: boolean;
}) {
  const value = field.source
    ? `source:${field.source.kind}`
    : field.smartType === "innovation_data"
      ? "source:innovation"
      : field.smartType === "user_data"
        ? "source:user"
        : field.smartType
          ? `smart:${field.smartType}`
          : dateTypeValue(field);
  const pick = (v: string) => {
    if (v.startsWith("source:")) {
      const kind = v.slice(7) as "innovation" | "user" | "reference" | "score" | "author";
      return onChange({
        source: {
          kind,
          key:
            kind === "innovation"
              ? "innovationName"
              : kind === "user" || kind === "author"
                ? "fullName"
                : kind === "score"
                  ? "total"
                  : undefined,
        },
        type: kind === "score" ? "number" : kind === "author" ? "text" : "textarea",
        smartType: undefined,
        userFieldKey: undefined,
        format: undefined,
        pattern: undefined,
        options: undefined,
        optionKeys: undefined,
        signature: undefined,
      });
    }
    if (v === ADMINISTRATIVE_DATE_TYPE)
      return onChange({
        source: undefined,
        type: "date",
        format: ADMINISTRATIVE_DATE_FORMAT,
        pattern: undefined,
        smartType: undefined,
        userFieldKey: undefined,
      });
    if (v === "date")
      return onChange({
        source: undefined,
        type: "date",
        format: undefined,
        pattern: undefined,
        smartType: undefined,
        userFieldKey: undefined,
      });
    if (v === "file")
      return onChange({
        source: undefined,
        type: "file",
        smartType: undefined,
        userFieldKey: undefined,
        pattern: undefined,
        format: undefined,
        options: undefined,
        optionKeys: undefined,
      });
    if (!v.startsWith("smart:"))
      return onChange({
        source: undefined,
        type: v as MarkerFieldType,
        smartType: undefined,
        userFieldKey: undefined,
        format: v === field.type ? field.format : undefined,
      });
    const smartType = v.slice(6) as SmartType;
    const userFieldKey =
      smartType === "user_data"
        ? USER_KEYS[0].key
        : smartType === "innovation_data"
          ? INNOVATION_KEYS[0].key
          : undefined;
    const type = typeForSource(smartType, userFieldKey, field.type);
    onChange({
      source: undefined,
      smartType,
      userFieldKey,
      type,
      format: type === field.type ? field.format : undefined,
      options: undefined,
      optionKeys: undefined,
    });
  };
  const keys =
    field.smartType === "user_data" ? USER_KEYS : field.smartType === "innovation_data" ? INNOVATION_KEYS : null;
  return (
    <>
      <label className={label}>
        Loại field
        <select aria-label={ariaLabel} className={input} value={value} onChange={(e) => pick(e.target.value)}>
          <optgroup label="Trường cơ bản">
            {types.flatMap((t) =>
              t === "date"
                ? [
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>,
                    <option key={ADMINISTRATIVE_DATE_TYPE} value={ADMINISTRATIVE_DATE_TYPE}>
                      {ADMINISTRATIVE_DATE_LABEL}
                    </option>,
                  ]
                : [
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>,
                  ],
            )}
            {pictures && <option value="repeat">Nhóm lặp lại</option>}
          </optgroup>
          <optgroup label="Trường thông minh">
            <option value="smart:academic_year">Năm học</option>
            <option value="smart:current_date">Ngày hiện tại</option>
            {authorTable !== undefined &&
              (authorTable || value === "source:author" ? (
                <option value="source:author">Thông tin tác giả của dòng</option>
              ) : (
                <option value="source:author" disabled>
                  Thông tin tác giả của dòng (chọn nguồn bảng "Tác giả của sáng kiến" trước)
                </option>
              ))}
            <option value="source:reference">Tham chiếu từ mẫu khác</option>
            <option value="source:innovation">Dữ liệu sáng kiến</option>
            <option value="source:user">Dữ liệu người dùng</option>
            <option value="source:score">Điểm hội đồng khoa</option>
            {pictures && (
              <>
                <option value="signature">{TYPE_LABELS.signature}</option>
                <option value="image">{TYPE_LABELS.image}</option>
              </>
            )}
          </optgroup>
        </select>
      </label>
      <SourceConfiguration field={field} onChange={onChange} showTypeSelector={false} />
      {field.type === "signature" && (
        <label className={label}>
          Người ký
          <select
            aria-label="Người ký"
            className={input}
            value={isUnitSignature(field) ? "unit" : "author"}
            onChange={(e) =>
              onChange(
                e.target.value === "unit"
                  ? { signer: { kind: "UNIT_ROLE", role: "QUAN_TRI_VIEN_KHOA", step: 2 }, fillStep: 2 }
                  : { signer: undefined, fillStep: undefined },
              )
            }
          >
            <option value="author">Người điền mẫu (tác giả)</option>
            <option value="unit">Trưởng đơn vị — ký sau khi Khoa duyệt</option>
          </select>
        </label>
      )}
      {keys && (
        <label className={label}>
          {field.smartType === "user_data" ? "Lấy thông tin nào của người dùng?" : "Lấy thông tin nào của sáng kiến?"}
          <select
            aria-label="Thông tin lấy tự động"
            className={input}
            value={field.userFieldKey ?? keys[0].key}
            onChange={(e) =>
              onChange({
                userFieldKey: e.target.value,
                type: typeForSource(field.smartType as SmartType, e.target.value, field.type),
              })
            }
          >
            {keys.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

// ==================================================================== sweep mode "Ô lựa chọn ☐"

/** Trong lúc quét thêm lựa chọn ☐: lựa chọn kế tiếp vào nhóm nào. */
export function ChoiceSweepCard({
  groups,
  value,
  onChange,
  onClose,
}: {
  groups: FieldSchema[];
  value: string;
  onChange: (group: string) => void;
  onClose: () => void;
}) {
  return (
    <Card
      title="Quét để thêm ô lựa chọn ☐"
      icon={<SquareCheck className="size-4 text-violet-600" />}
      tone="amber"
      onClose={onClose}
      data-choice-sweep
    >
      <p className="text-xs text-slate-600">
        Giữ Shift và quét chữ của từng lựa chọn (ví dụ “Nam”, “Nữ”): mỗi lần quét thêm một ô ☐ ngay trước chữ đó.
      </p>
      <label className={label}>
        Thêm vào nhóm
        <select aria-label="Nhóm lựa chọn" className={input} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">+ Tạo nhóm mới ở lần quét tiếp theo</option>
          {groups.map((g) => (
            <option key={g.name} value={g.name}>
              {g.label} [{g.name}] · {(g.options ?? []).length} lựa chọn
            </option>
          ))}
        </select>
      </label>
    </Card>
  );
}

/** Một chỗ trống ngày / năm học tìm thấy trong văn bản, đề xuất để tạo. */
export interface DateCandidate {
  id: string;
  /** the line as written ("TP.HCM, ngày ..... tháng ... năm 2025") */
  context: string;
  kind: "date" | "academicYear";
  /** a printed year ("năm 2025", "Năm học 2024-2025") that becomes a variable too */
  written: boolean;
}

/** Thẻ đề xuất tạo biến cho các dòng ngày / năm học tìm thấy. */
export function DateScanCard({
  candidates,
  busy,
  onCreate,
  onClose,
}: {
  candidates: DateCandidate[];
  busy: boolean;
  onCreate: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [checked, setChecked] = useState(() => new Set(candidates.map((c) => c.id)));
  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <Card
      title="Ngày tháng / năm học trong văn bản"
      icon={<CalendarDays className="size-4 text-[#21409A]" />}
      tone="blue"
      onClose={onClose}
      data-date-scan
    >
      {candidates.length === 0 ? (
        <p className="text-xs text-slate-600">
          Không còn dòng “ngày … tháng … năm …” (kể cả để trống), “…/…/…” hay “năm học 20… - 20…” nào chưa thành biến.
        </p>
      ) : (
        <>
          <p className="text-xs text-slate-600">
            Mỗi dòng ngày thành <b>một biến ngày</b>: ô ngày, tháng, năm điền riêng nhưng người dùng chỉ chọn một ngày
            trên form. Năm in sẵn (vd “năm 2025”) cũng được thay để mẫu dùng được các năm sau.
          </p>
          <ul className="max-h-56 space-y-1 overflow-auto">
            {candidates.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 text-xs hover:bg-slate-50">
                  <input type="checkbox" className="mt-0.5" checked={checked.has(c.id)} onChange={() => toggle(c.id)} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-800" title={c.context}>
                      {c.context}
                    </span>
                    <span className="text-slate-500">
                      {c.kind === "date" ? "Biến ngày" : "Biến năm học"}
                      {c.written ? " · thay năm in sẵn" : ""}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            className="w-full bg-[#21409A] text-white hover:bg-[#1b347d]"
            disabled={busy || checked.size === 0}
            onClick={() => onCreate([...checked])}
          >
            Tạo {checked.size} biến
          </Button>
        </>
      )}
    </Card>
  );
}

// ==================================================================== 2. sửa biến đang chọn

/** "Mục" of the document the variable belongs to; suggests the sections already typed so "II." and "II. " do not split. */
function SectionInput({
  field,
  sections,
  onChange,
}: {
  field: FieldSchema;
  sections: string[];
  onChange: (patch: Partial<FieldSchema>) => void;
}) {
  const list = useId();
  return (
    <label className={label}>
      Mục trong văn bản
      <input
        aria-label="Mục trong văn bản"
        list={list}
        maxLength={200}
        className={input}
        placeholder="Vd. I. Thông tin chung"
        value={field.section ?? ""}
        onChange={(e) => onChange({ section: e.target.value })}
        onBlur={(e) => onChange({ section: e.target.value.trim() || undefined })}
      />
      <datalist id={list}>
        {sections.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <span className="mt-1 block font-normal text-slate-500">
        Form nhập gom các ô cùng mục vào một thẻ. Để trống: ô nằm ở thẻ chung cuối form.
      </span>
    </label>
  );
}

/** Sửa biến đang chọn: tên, nhãn, kiểu, nguồn, bắt buộc, bố cục. */
export function FieldEditor({
  field,
  image,
  occurrences,
  textWrap,
  busy,
  inRepeat,
  sections = [],
  onChange,
  onRename,
  onDelete,
  onDuplicate,
  onReveal,
  onWrap,
  onResize,
  onTextLayout,
  onClose,
}: {
  field: FieldSchema;
  image?: PlacedImage;
  occurrences: PlacedVariable[];
  textWrap: V3TextWrap;
  busy: boolean;
  inRepeat?: boolean;
  /** các mục đã dùng trong biểu mẫu, đưa ra làm gợi ý */
  sections?: string[];
  onChange: (patch: Partial<FieldSchema>) => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onReveal: (id: string) => void;
  onWrap: (imageId: string, wrap: V3WrapType) => void;
  onResize: (imageId: string, widthPt: number, heightPt: number) => void;
  onTextLayout: (wrap: V3TextWrap, widthPt?: number) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(field.name);
  const [size, setSize] = useState({
    w: Math.round((image?.widthPx ?? 200) / PX_PER_PT),
    h: Math.round((image?.heightPx ?? 80) / PX_PER_PT),
  });
  const [boxWidth, setBoxWidth] = useState(150);
  const picture = isPictureType(field.type);
  const textLike = !picture && !isChoiceType(field.type) && field.type !== "table";
  const { tag, Icon } = fieldBadge(field);
  return (
    <Card
      field={field}
      onClose={onClose}
      data-field-editor
      icon={<Icon className="size-4 shrink-0" />}
      title={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          Chỉnh sửa biến<span className="text-[13px] font-normal normal-case">{tag.toLocaleLowerCase("vi")}</span>
        </span>
      }
    >
      <label className={label}>
        Nhãn hiển thị trên form
        <input
          aria-label="Nhãn trên form"
          className={input}
          value={field.label}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </label>
      {/* biến con của bảng / nhóm lặp lại đi theo mục của biến cha */}
      {!inRepeat && <SectionInput field={field} sections={sections} onChange={onChange} />}
      {field.type !== "table" && (
        <label className={label}>
          Mã biến (trong Word)
          <div className="mt-1 flex gap-1">
            <input
              className={`${input} mt-0 flex-1 font-mono`}
              value={name}
              onChange={(e) => setName(e.target.value.trim())}
            />
            <Button size="sm" variant="soft" disabled={busy || name === field.name} onClick={() => onRename(name)}>
              Đổi
            </Button>
          </div>
        </label>
      )}
      {field.type !== "table" && field.type !== "repeat" && <FieldPlaceholderInput field={field} onChange={onChange} />}
      {textLike && <TypeSourceFields field={field} onChange={onChange} pictures={!inRepeat} />}
      {isChoiceType(field.type) && (
        <label className={label}>
          Cách chọn
          <select
            className={input}
            value={field.type}
            onChange={(e) => onChange({ type: e.target.value as MarkerFieldType })}
          >
            <option value="radio">Chỉ chọn một</option>
            <option value="checkbox">Chọn nhiều</option>
          </select>
          <span className="mt-1 block font-normal text-slate-500">
            Lựa chọn: {(field.options ?? []).join(", ") || "—"}. Quét thêm chữ trong văn bản để thêm lựa chọn.
          </span>
        </label>
      )}
      {field.type === "select" && (
        <label className={label}>
          Các lựa chọn (mỗi dòng một mục)
          <textarea
            className={`${input} h-20`}
            value={(field.options ?? []).join("\n")}
            onChange={(e) =>
              onChange({
                options: e.target.value
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean),
                optionKeys: undefined,
              })
            }
          />
        </label>
      )}
      {field.type !== "table" && (
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={!!field.required}
            onChange={(e) => onChange({ required: e.target.checked })}
          />
          Bắt buộc nhập
        </label>
      )}

      {/* nguồn của bảng trước: "Tác giả của sáng kiến" mở thêm kiểu cột "Thông tin tác giả của dòng" */}
      {field.type === "table" && <SourceConfiguration field={field} onChange={onChange} />}

      {/* bảng lấy danh sách hệ thống: cột nối trong phần "Hệ thống tự lấy"; bảng người điền nhập: cấu hình từng cột */}
      {field.type === "table" && field.source?.kind !== "system" && (
        <TableColumnsEditor
          field={field}
          onChange={onChange}
          rules={(c, set) => (
            <TypeSourceFields
              field={c}
              onChange={set}
              types={COLUMN_TYPES}
              ariaLabel={`Kiểu cột ${c.name}`}
              authorTable={field.source?.kind === "authors"}
            />
          )}
          placeholder={(c, set) => <FieldPlaceholderInput field={c} onChange={set} />}
        />
      )}

      {(picture || isChoiceType(field.type)) && (
        <TypeSourceFields field={field} onChange={onChange} types={[field.type]} />
      )}
      {picture && image && (
        <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/40 p-2 text-xs text-slate-700">
          <div>
            <p className="mb-1 font-medium">Bố cục với chữ</p>
            <WrapPicker<V3WrapType>
              options={WRAP_OPTIONS}
              value={image.placement === "inline" ? "Inline" : (image.wrap ?? "Square")}
              onChange={(w) => onWrap(image.imageId, w)}
              disabled={busy}
              testId="picture"
            />
          </div>
          <div className="flex items-end gap-1">
            <label className="flex-1">
              Rộng (pt)
              <input
                type="number"
                min={20}
                max={500}
                className={input}
                value={size.w}
                onChange={(e) => setSize({ ...size, w: Number(e.target.value) })}
              />
            </label>
            <label className="flex-1">
              Cao (pt)
              <input
                type="number"
                min={10}
                max={500}
                className={input}
                value={size.h}
                onChange={(e) => setSize({ ...size, h: Number(e.target.value) })}
              />
            </label>
            <Button size="sm" variant="soft" disabled={busy} onClick={() => onResize(image.imageId, size.w, size.h)}>
              Áp dụng
            </Button>
          </div>
          <p className="text-slate-500">
            Kéo khung trên trang để đặt vị trí, kéo góc để đổi kích thước. Ảnh người dùng tải lên được co vừa khung.
          </p>
        </div>
      )}

      {textLike && !inRepeat && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700">
          <div>
            <p className="mb-1 font-medium">Bố cục với chữ</p>
            <WrapPicker<V3TextWrap>
              options={TEXT_WRAP_OPTIONS}
              value={textWrap}
              onChange={(w) => onTextLayout(w)}
              disabled={busy}
              testId="text"
            />
          </div>
          {textWrap !== "Inline" && (
            <>
              <div className="flex items-end gap-1">
                <label className="flex-1">
                  Rộng ô (pt)
                  <input
                    type="number"
                    min={20}
                    max={500}
                    className={input}
                    value={boxWidth}
                    onChange={(e) => setBoxWidth(Number(e.target.value))}
                  />
                </label>
                <Button size="sm" variant="soft" disabled={busy} onClick={() => onTextLayout(textWrap, boxWidth)}>
                  Áp dụng
                </Button>
              </div>
              <p className="text-slate-500">
                Kéo khung trên trang để đặt biến ở vị trí bất kỳ. Ô tự cao thêm khi nội dung dài.
              </p>
            </>
          )}
        </div>
      )}

      {!picture && field.type !== "table" && !isChoiceType(field.type) && (
        <details className="rounded-lg border border-slate-200 p-2 text-xs">
          <summary className="cursor-pointer font-medium text-slate-700">Kiểm tra dữ liệu & định dạng</summary>
          <div className="mt-2">
            <MarkerFieldConfiguration field={field} onChange={onChange} />
          </div>
        </details>
      )}

      {field.type !== "table" && (
        <div className="text-xs text-slate-600">
          <p className="mb-1 font-medium">Vị trí trong văn bản ({occurrences.length})</p>
          <div className="flex flex-wrap gap-1">
            {occurrences.map((o, i) => (
              <button
                key={o.id}
                type="button"
                onClick={() => onReveal(o.id)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 hover:bg-slate-100"
              >
                <LocateFixed className="size-3" />
                {o.option ? o.option : `#${i + 1}`}
                {o.floating ? " · ô nổi" : ""}
              </button>
            ))}
            {occurrences.length === 0 && (
              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-700">chưa đặt trong văn bản</span>
            )}
          </div>
        </div>
      )}

      {field.type !== "table" && !inRepeat && (
        <p className="flex items-start gap-1.5 rounded-md bg-blue-50 px-2 py-1.5 text-xs text-[#21409A]" data-drag-hint>
          <Hand className="mt-0.5 size-3.5 shrink-0" />
          {picture
            ? "Kéo khung trên trang để đặt vị trí; kéo góc để đổi kích thước."
            : "Kéo badge trên trang để di chuyển sang chỗ khác trong dòng hoặc ô bảng; giữ Alt khi thả để đặt tự do (ô nổi)."}
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {textLike && (
          <Button
            size="sm"
            variant="soft"
            disabled={busy || occurrences.length === 0}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onDuplicate}
            title="Thêm một bản của biến này ngay cạnh nó, rồi kéo tới chỗ khác: khi điền form, mọi bản nhận cùng giá trị"
          >
            <Copy className="size-4" />
            Nhân bản
          </Button>
        )}
        <Button size="sm" variant="dangerSoft" className="ml-auto text-rose-700" disabled={busy} onClick={onDelete}>
          <Trash2 className="size-4" />
          Xoá
        </Button>
      </div>
    </Card>
  );
}

// ==================================================================== 3. danh sách

/** Sửa nhóm lặp: tên, mục, các trường con. */
export function RepeatGroupEditor({
  group,
  busy,
  sections = [],
  onChange,
  onEditChild,
  onDeleteChild,
  onDelete,
  onClose,
}: {
  group: FieldSchema;
  busy: boolean;
  sections?: string[];
  onChange: (patch: Partial<FieldSchema>) => void;
  onEditChild: (name: string) => void;
  onDeleteChild: (name: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(group.label);
  const [repeatable, setRepeatable] = useState(group.repeatable !== false);
  return (
    <Card
      title="Chỉnh sửa nhóm"
      field={group}
      icon={<Layers className="size-4 shrink-0" />}
      onClose={onClose}
      data-repeat-editor
    >
      <label className="block text-sm font-medium text-slate-700">
        Tên nhóm
        <input aria-label="Tên nhóm" className={input} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <SectionInput field={group} sections={sections} onChange={onChange} />
      <SourceConfiguration field={group} onChange={onChange} />
      <label className="flex items-center gap-2 text-sm text-slate-800">
        <input type="checkbox" checked={repeatable} onChange={(e) => setRepeatable(e.target.checked)} />
        Cho phép lặp lại nhiều lần
      </label>
      <div className="space-y-3">
        <p className="text-sm text-slate-600">Các biến con trong nhóm:</p>
        <ul className="space-y-2">
          {(group.columns ?? []).map((child) => (
            <FieldListItem
              key={child.name}
              field={child}
              disabled={busy}
              onSelect={() => onEditChild(child.name)}
              onDelete={() => onDeleteChild(child.name)}
              editLabel={`Sửa biến con ${child.label}`}
              deleteLabel={`Xóa biến con ${child.label}`}
            />
          ))}
          {!group.columns?.length && (
            <li className="text-sm text-slate-600">Giữ Shift và quét chữ bên trong nhóm để tạo biến con.</li>
          )}
        </ul>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
        <Button
          type="button"
          disabled={busy || !name.trim()}
          className="bg-[#21409A] text-white hover:bg-[#1b347d]"
          onClick={() => onChange({ label: name.trim(), repeatable })}
        >
          Cập nhật nhóm
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Hủy
        </Button>
        <Button
          type="button"
          variant="dangerSoft"
          disabled={busy}
          aria-label="Xóa nhóm"
          className="ml-auto text-rose-700"
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </Card>
  );
}

type Group = "all" | "text" | "smart" | "choice" | "picture" | "table" | "repeat";
const GROUPS: { value: Group; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "text", label: "Văn bản" },
  { value: "smart", label: "Thông minh" },
  { value: "choice", label: "Lựa chọn" },
  { value: "picture", label: "Chữ ký/Ảnh" },
  { value: "table", label: "Bảng" },
  { value: "repeat", label: "Nhóm lặp lại" },
];
const groupOf = (f: FieldSchema): Group =>
  f.type === "repeat"
    ? "repeat"
    : f.type === "table"
      ? "table"
      : isPictureType(f.type)
        ? "picture"
        : isChoiceType(f.type) || f.type === "select"
          ? "choice"
          : f.smartType
            ? "smart"
            : "text";

function FieldListItem({
  field,
  active = false,
  disabled = false,
  onSelect,
  onDelete,
  editLabel,
  deleteLabel,
  children,
}: {
  field: FieldSchema;
  active?: boolean;
  disabled?: boolean;
  onSelect: () => void;
  onDelete: () => void;
  editLabel?: string;
  deleteLabel?: string;
  children?: ReactNode;
}) {
  const { tag, cls, Icon } = fieldBadge(field);
  const action =
    "flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21409A] disabled:cursor-not-allowed disabled:opacity-50";
  return (
    <li
      data-variable-card={field.name}
      className={`rounded-xl border px-2 py-1.5 ${cls} ${active ? "outline-2 outline-offset-2 outline-[#21409A]" : ""}`}
    >
      <div className="flex items-start gap-2">
        <Icon aria-hidden="true" className="mt-1 size-4 shrink-0" />
        <button
          type="button"
          disabled={disabled}
          aria-current={active ? "true" : undefined}
          onClick={onSelect}
          className="min-w-0 flex-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21409A] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="block break-words text-sm font-semibold leading-5 text-slate-900">{field.label}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] leading-4">
            <code className="break-all">[{field.name}]</code>
            <span>{tag.toLocaleLowerCase("vi")}</span>
            {field.required && <span className="font-medium text-rose-800">Bắt buộc</span>}
            {children}
          </span>
        </button>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            disabled={disabled}
            aria-label={editLabel ?? `Sửa biến ${field.name}`}
            title="Sửa cấu hình"
            onClick={onSelect}
            className={action}
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            disabled={disabled}
            aria-label={deleteLabel ?? `Xoá biến ${field.name}`}
            title="Xoá biến"
            onClick={onDelete}
            className={`${action} text-rose-700 hover:bg-rose-100`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

/** Danh sách biến, tìm kiếm và lọc theo nhóm. */
export function FieldList({
  fields,
  placed,
  selected,
  onSelect,
  onDelete,
}: {
  fields: FieldSchema[];
  placed: PlacedVariable[];
  selected: string | null;
  onSelect: (name: string) => void;
  onDelete: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<Group>("all");
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of placed) {
      if (p.groupKey) continue;
      const key = p.kind === "table" ? (p.tableKey ?? "") : p.kind === "column" ? "" : p.key;
      if (key) c[key] = (c[key] ?? 0) + 1;
    }
    return c;
  }, [placed]);
  const q = query.trim().toLowerCase();
  const shown = fields.filter(
    (f) => (group === "all" || groupOf(f) === group) && (!q || f.name.includes(q) || f.label.toLowerCase().includes(q)),
  );
  return (
    <div className="space-y-3">
      <DataTableToolbar
        searchValue={query}
        onSearchChange={(value) => setQuery(value)}
        searchPlaceholder="Tìm theo nhãn hoặc mã biến…"
        className="w-full"
      />
      <div className="flex flex-wrap gap-1">
        {GROUPS.map((g) => {
          const n = g.value === "all" ? fields.length : fields.filter((f) => groupOf(f) === g.value).length;
          if (g.value !== "all" && !n) return null;
          return (
            <button
              key={g.value}
              type="button"
              onClick={() => setGroup(g.value)}
              aria-pressed={group === g.value}
              className={`min-h-8 rounded-md border px-2 py-1 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21409A] ${group === g.value ? "border-[#21409A] bg-[#21409A] text-white" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}
            >
              {g.label} {n}
            </button>
          );
        })}
      </div>
      {!fields.length && (
        <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
          Giữ Shift và quét chuột lên một đoạn chữ trong văn bản (ví dụ "Họ và tên") để tạo biến đầu tiên. Bôi đen không
          giữ Shift là sửa chữ bình thường. Dùng thanh công cụ để chèn ô chữ ký, ô ảnh hoặc quét bảng.
        </p>
      )}
      <ul aria-label="Danh sách biến" className="space-y-2">
        {shown.map((f) => {
          const count = counts[f.name] ?? 0;
          const active = selected === f.name;
          return (
            <FieldListItem
              key={f.name}
              field={f}
              active={active}
              onSelect={() => onSelect(f.name)}
              onDelete={() => onDelete(f.name)}
            >
              {f.type === "table" && <span>{f.columns?.length ?? 0} cột</span>}
              {f.type === "repeat" && <span>{f.columns?.length ?? 0} biến con</span>}
              {count > 1 && f.type !== "table" && <span>×{count}</span>}
              {count === 0 && <span className="text-rose-800">chưa đặt</span>}
            </FieldListItem>
          );
        })}
      </ul>
      {fields.length > 0 && !shown.length && <p className="text-xs text-slate-500">Không có biến phù hợp.</p>}
    </div>
  );
}

// ==================================================================== bảng

export type { TableEdits } from "./tableScan";

/** Panel quét bảng. */
export function TablePanel({
  tables,
  edits,
  busy,
  onEdit,
  onApply,
  onClose,
}: {
  tables: V3TableAnalysis[];
  edits: TableEdits;
  busy: boolean;
  onEdit: (e: TableEdits) => void;
  onApply: (indexes: number[]) => void;
  onClose: () => void;
}) {
  const data = tables.filter((t) => t.dataTable);
  const layout = tables.length - data.length;
  return (
    <Card title={`Bảng dữ liệu (${data.length})`} icon={<Table2 className="size-4 text-cyan-700" />} onClose={onClose}>
      {layout > 0 && (
        <p className="text-xs text-slate-500">
          {layout} bảng không có viền ngoài đầy đủ (quốc hiệu, khối ký…) được bỏ qua.
        </p>
      )}
      {data.map((t) => {
        const edit = edits[t.index];
        if (!edit) return null;
        const setEdit = (patch: Partial<typeof edit>) => onEdit({ ...edits, [t.index]: { ...edit, ...patch } });
        const error = tableEditError(t, edit);
        const setRange = (start: number, count: number) =>
          onEdit({ ...edits, [t.index]: resizeTableEdit(t, edit, start, count) });
        return (
          <div key={t.index} className="rounded-lg border border-slate-200 p-2">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
              <b>Bảng {t.index + 1}</b>
              <span className="text-slate-500">
                {t.rowCount} hàng · tiêu đề {t.headerRows} hàng · {t.gridColumns} cột
              </span>
              {t.scanned && <span className="rounded bg-emerald-100 px-1 text-emerald-700">đã quét</span>}
            </div>
            <label className={label}>
              Tên bảng
              <input
                className={`${input} font-mono`}
                disabled={t.scanned}
                value={edit.key}
                onChange={(e) => setEdit({ key: e.target.value.trim() })}
              />
            </label>
            <label className="mt-2 block text-sm">
              Hàng bắt đầu lặp
              <input
                aria-label={`Hàng bắt đầu cụm bảng ${t.index + 1}`}
                type="number"
                min={1}
                max={t.rowCount + (t.templateRow === null ? 1 : 0)}
                className={input}
                value={(edit.templateRow ?? t.templateRow ?? t.headerRows) + 1}
                onChange={(e) => setRange(Number(e.target.value) - 1, edit.templateRowCount ?? 1)}
              />
            </label>
            <label className="mt-2 block text-sm">
              Số hàng trong một cụm mẫu
              <input
                aria-label={`Số dòng cụm mẫu bảng ${t.index + 1}`}
                type="number"
                min={1}
                max={100}
                className={input}
                value={edit.templateRowCount ?? 1}
                onChange={(e) => setRange(edit.templateRow ?? t.templateRow ?? t.headerRows, Number(e.target.value))}
              />
            </label>
            {t.cells?.length ? (
              <div className="mt-3">
                <TableScanPreview table={t} edit={edit} onChange={setEdit} />
              </div>
            ) : (
              <>
                <div className="mt-2 grid grid-cols-2 gap-1 text-xs font-medium text-slate-500">
                  <span>Tiêu đề cột</span>
                  <span>Mã biến</span>
                </div>
                {edit.columns.map((c, i) => (
                  <div key={`${c.gridStart}.${i}`} className="mb-1 flex flex-wrap gap-1 text-xs">
                    <input
                      className="w-1/2 rounded border border-slate-300 p-1"
                      value={c.label}
                      onChange={(e) =>
                        setEdit({
                          columns: edit.columns.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                        })
                      }
                    />
                    <input
                      className="w-1/2 rounded border border-slate-300 p-1 font-mono text-cyan-800"
                      value={c.key}
                      onChange={(e) =>
                        setEdit({
                          columns: edit.columns.map((x, j) => (j === i ? { ...x, key: e.target.value.trim() } : x)),
                        })
                      }
                    />
                    <label className="flex items-center gap-1">
                      Dòng
                      <input
                        aria-label={`Dòng của biến ${c.key}`}
                        type="number"
                        min={1}
                        max={edit.templateRowCount ?? 1}
                        className="w-14 rounded border p-1"
                        value={(c.rowOffset ?? 0) + 1}
                        onChange={(e) =>
                          setEdit({
                            columns: edit.columns.map((x, j) =>
                              j === i ? { ...x, rowOffset: Number(e.target.value) - 1 } : x,
                            ),
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="rounded border px-2"
                      aria-label={`Thêm biến ở dòng khác cột ${c.key}`}
                      onClick={() =>
                        setEdit({
                          columns: [
                            ...edit.columns,
                            {
                              ...c,
                              key: `${c.key}_moi`,
                              rowOffset: Math.min((c.rowOffset ?? 0) + 1, (edit.templateRowCount ?? 1) - 1),
                            },
                          ],
                        })
                      }
                    >
                      Thêm biến
                    </button>
                    <button
                      type="button"
                      className="rounded border px-2"
                      aria-label={`Bỏ biến cột ${c.key}`}
                      onClick={() => setEdit({ columns: edit.columns.filter((_, j) => j !== i) })}
                    >
                      Bỏ biến
                    </button>
                  </div>
                ))}
              </>
            )}
            {error && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {error}
              </p>
            )}
            {t.warnings.map((w) => (
              <p key={w} className="text-xs text-amber-700">
                ⚠ {w}
              </p>
            ))}
            <Button
              size="sm"
              variant="soft"
              className="mt-1 w-full"
              disabled={busy || !!error}
              onClick={() => onApply([t.index])}
            >
              {t.scanned ? "Quét lại bảng này" : "Tạo biến cho bảng này"}
            </Button>
          </div>
        );
      })}
      {data.length > 1 && (
        <Button
          size="sm"
          className="w-full"
          disabled={busy || data.some((t) => !edits[t.index] || !!tableEditError(t, edits[t.index]))}
          onClick={() => onApply(data.map((t) => t.index))}
        >
          Quét tất cả bảng
        </Button>
      )}
    </Card>
  );
}

// ==================================================================== khung

/** Khung của cột bên phải (thu gọn, đổi độ rộng). */
export function PanelFrame({
  count,
  collapsed,
  onCollapse,
  width,
  onWidth,
  children,
}: {
  count: number;
  collapsed: boolean;
  onCollapse: () => void;
  width: number;
  onWidth: (w: number) => void;
  children: ReactNode;
}) {
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const right = e.currentTarget.parentElement!.getBoundingClientRect().right;
    const move = (m: PointerEvent) => onWidth(right - m.clientX);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <aside
      aria-label="Cấu hình biến"
      className={`relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 ${collapsed ? "w-12" : ""}`}
    >
      {!collapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để đổi độ rộng cột cấu hình"
          aria-valuenow={width}
          tabIndex={0}
          className="absolute inset-y-0 left-0 z-10 hidden w-1.5 cursor-col-resize hover:bg-[#21409A]/30 focus-visible:bg-[#21409A]/40 lg:block"
          onPointerDown={drag}
          onDoubleClick={() => onWidth(400)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              onWidth(width + (e.key === "ArrowLeft" ? 40 : -40));
            }
          }}
        />
      )}
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        {!collapsed && (
          <>
            <List className="size-4 text-[#21409A]" />
            <h2 className="text-sm font-semibold text-primary">Danh sách thuộc tính</h2>
            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-[#21409A]">{count}</span>
          </>
        )}
        <button
          type="button"
          onClick={onCollapse}
          aria-label={collapsed ? "Mở cột cấu hình" : "Thu gọn cột cấu hình"}
          className="ml-auto rounded p-1 text-slate-500 hover:bg-slate-100"
        >
          {collapsed ? <PanelRightOpen className="size-4" /> : <PanelRightClose className="size-4" />}
        </button>
      </div>
      {!collapsed && <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">{children}</div>}
    </aside>
  );
}
