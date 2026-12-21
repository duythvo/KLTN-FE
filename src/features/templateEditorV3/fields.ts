import { inferType, uniqueName, variableKey } from "@/lib/variableNames";
import type { FieldSchema, MarkerFieldType } from "@/services/formTemplate.types";
import type { PlacedVariable } from "./adapter";
import type { V3TableAnalysis } from "./api";

/** Nhãn các kiểu trường. */
export const TYPE_LABELS: Record<MarkerFieldType, string> = {
  text: "Văn bản",
  textarea: "Đoạn văn",
  date: "Ngày",
  number: "Số",
  currency: "Tiền",
  tel: "Điện thoại",
  email: "Email",
  idNumber: "CCCD/CMND",
  select: "Danh sách chọn",
  radio: "Chọn một",
  checkbox: "Đánh dấu",
  signature: "Chữ ký",
  table: "Bảng",
  image: "Hình ảnh",
  file: "Tệp đính kèm",
  repeat: "Nhóm lặp lại",
};

/** Các kiểu biến văn bản được quét có thể nhận (ảnh, bảng và lựa chọn có công cụ riêng). */
export const TEXT_TYPES: MarkerFieldType[] = [
  "text",
  "textarea",
  "date",
  "number",
  "currency",
  "tel",
  "email",
  "idNumber",
  "select",
  "file",
];
/** Các kiểu dùng được cho cột bảng. */
export const COLUMN_TYPES: MarkerFieldType[] = [
  "text",
  "textarea",
  "date",
  "number",
  "currency",
  "tel",
  "email",
  "idNumber",
  "file",
];

/** Kiểu ảnh (chữ ký, hình ảnh). */
export function isPictureType(type: MarkerFieldType) {
  return type === "signature" || type === "image";
}
/** Kiểu lựa chọn (radio, checkbox). */
export function isChoiceType(type: MarkerFieldType) {
  return type === "radio" || type === "checkbox";
}

/** Làm sạch nhãn quét được: bỏ số thứ tự đầu dòng, dấu hai chấm và dấu chấm cuối. */
export function cleanLabel(text: string) {
  return text
    .replace(/\s+/g, " ")
    .replace(/^[\d.)\-–•\s]+/, "")
    .replace(/[:：.…\s]+$/, "")
    .trim();
}

/** Đề xuất trường từ chữ vừa quét: nhãn, tên biến không trùng, kiểu đoán từ nhãn. */
export function suggestField(selected: string, used: Iterable<string>): FieldSchema {
  const label = cleanLabel(selected) || selected.trim();
  const inferred = inferType(label);
  const type: MarkerFieldType = TEXT_TYPES.includes(inferred) ? inferred : "text";
  return { name: uniqueName(variableKey(label), new Set(used)), label, type, required: false, confidence: 1 };
}

/** Dựng trường bảng từ kết quả quét bảng (giữ cấu hình cũ của các cột đã có). */
export function tableField(
  table: V3TableAnalysis,
  key: string,
  columns: { key: string; label: string }[],
  previous?: FieldSchema,
): FieldSchema {
  const old = new Map((previous?.columns ?? []).map((c) => [c.name, c]));
  return {
    name: key,
    label: previous?.label ?? `Bảng ${table.index + 1}`,
    type: "table",
    required: previous?.required ?? false,
    confidence: 1,
    // quét lại bảng giữ nguồn dữ liệu đã chọn (danh sách hệ thống…)
    ...(previous?.source ? { source: previous.source } : {}),
    // cột đã cấu hình giữ kiểu / bắt buộc / định dạng; chỉ nhãn đi theo panel quét bảng
    columns: columns.map((c) => {
      const before = old.get(c.key);
      return before
        ? { ...before, label: c.label || before.label }
        : { name: c.key, label: c.label || c.key, type: "text", confidence: 1 };
    }),
  };
}

/** Kết quả đối chiếu cấu hình với văn bản. */
export interface Reconciled {
  fields: FieldSchema[];
  /** các trường đã cấu hình nhưng không (hoặc không còn) có trong văn bản */
  unplaced: string[];
}

/** Đường dẫn của biến đã đặt: "<nhóm>.<khóa>" nếu nằm trong nhóm lặp, không thì "<khóa>". */
export const placedPath = (p: PlacedVariable) => (p.groupKey ? `${p.groupKey}.${p.key}` : p.key);

/** Mọi trường kèm đường dẫn, gồm cả trường con của nhóm lặp. */
export function fieldEntries(fields: FieldSchema[]): { path: string; field: FieldSchema; index: number }[] {
  return fields.flatMap((field, index) => [
    { path: field.name, field, index },
    ...(field.type === "repeat"
      ? (field.columns ?? []).map((child, i) => ({ path: `${field.name}.${child.name}`, field: child, index: i }))
      : []),
  ]);
}

/** Trường theo đường dẫn. */
export const fieldAt = (fields: FieldSchema[], path: string) =>
  fieldEntries(fields).find((entry) => entry.path === path)?.field;

/** Đổi (hoặc xóa khi trả null) trường tại đường dẫn. */
export function changeFieldAt(
  fields: FieldSchema[],
  path: string,
  update: (field: FieldSchema) => FieldSchema | null,
): FieldSchema[] {
  const [parent, child] = path.split(".");
  return fields.flatMap((field) => {
    if (field.name !== parent) return [field];
    if (!child) {
      const next = update(field);
      return next ? [next] : [];
    }
    return [
      {
        ...field,
        columns: (field.columns ?? []).flatMap((item) => {
          if (item.name !== child) return [item];
          const next = update(item);
          return next ? [next] : [];
        }),
      },
    ];
  });
}

/**
 * Đối chiếu cấu hình với các biến đang có trong văn bản: DOCX quyết định biến nằm ở đâu, `fields` quyết định biến
 * hoạt động thế nào. Thêm cấu hình cho control mới xuất hiện (hoàn tác, dán, quét bảng) và báo các trường đã mất.
 */
export function reconcile(
  fields: FieldSchema[],
  placed: PlacedVariable[],
  saved = new Map<string, FieldSchema>(),
  seen = new Set<string>(),
): Reconciled {
  const byName = new Map(fields.map((f) => [f.name, f]));
  const next = [...fields];
  const add = (f: FieldSchema) => {
    byName.set(f.name, f);
    next.push(f);
  };
  for (const p of placed.filter((p) => !p.groupKey)) {
    if (p.kind === "repeat" && !byName.has(p.key)) {
      add({ name: p.key, label: p.alias || p.key, type: "repeat", columns: [], repeatable: true, confidence: 1 });
    }
    if (p.kind === "scalar" && !byName.has(p.key)) {
      const type: MarkerFieldType =
        p.controlType === "date" ? "date" : p.controlType === "checkbox" ? "checkbox" : "text";
      add({ name: p.key, label: p.alias || p.key, type, required: false, confidence: 1 });
    }
    if (p.kind === "option") {
      const f = byName.get(p.key);
      const option = p.option ?? "";
      const optionLabel = (p.alias ?? "").split(": ").slice(1).join(": ") || option;
      if (!f)
        add({
          name: p.key,
          label: (p.alias ?? p.key).split(": ")[0],
          type: "radio",
          options: [optionLabel],
          optionKeys: [option],
          confidence: 1,
        });
      else if (!(f.optionKeys ?? []).includes(option)) {
        const updated = {
          ...f,
          options: [...(f.options ?? []), optionLabel],
          optionKeys: [...(f.optionKeys ?? []), option],
        };
        next[next.indexOf(f)] = updated;
        byName.set(f.name, updated);
      }
    }
    if (p.kind === "table" && p.tableKey && !byName.has(p.tableKey)) {
      const columns = placed
        .filter((c) => c.kind === "column" && c.tableKey === p.tableKey)
        .map((c) => ({ name: c.key, label: c.alias || c.key, type: "text" as MarkerFieldType, confidence: 1 }));
      add({ name: p.tableKey, label: p.alias || p.tableKey, type: "table", columns, confidence: 1 });
    }
  }
  const withChildren = next.map((group) => {
    if (group.type !== "repeat") return group;
    const members = placed.filter((p) => p.groupKey === group.name && (p.kind === "scalar" || p.kind === "option"));
    const columns = (group.columns ?? []).filter(
      (f) => !seen.has(`${group.name}.${f.name}`) || members.some((p) => p.key === f.name),
    );
    for (const member of members) {
      if (columns.some((f) => f.name === member.key)) continue;
      const previous = saved.get(`${group.name}.${member.key}`) ?? fields.find((f) => f.name === member.key);
      const inferred = reconcile(
        previous ? [previous] : [],
        members.filter((p) => p.key === member.key).map((p) => ({ ...p, groupKey: undefined })),
      );
      if (inferred.fields[0]) columns.push(inferred.fields[0]);
    }
    const positions = new Map(members.map((p, index) => [p.key, index]));
    columns.sort((a, b) => (positions.get(a.name) ?? Infinity) - (positions.get(b.name) ?? Infinity));
    return { ...group, columns };
  });
  const present = new Set(
    placed
      .filter((p) => !p.groupKey)
      .flatMap((p) => (p.kind === "table" ? [p.tableKey ?? ""] : p.kind === "column" ? [] : [p.key])),
  );
  return { fields: withChildren, unplaced: withChildren.filter((f) => !present.has(f.name)).map((f) => f.name) };
}

const COLORS: Record<
  "text" | "choice" | "picture" | "table" | "user" | "innovation" | "auto",
  { bg: string; border: string; fg: string }
> = {
  text: { bg: "#e0ecff", border: "#3b6fd8", fg: "#1d3f8f" },
  user: { bg: "#ffe4e6", border: "#e11d48", fg: "#9f1239" },
  innovation: { bg: "#fef3c7", border: "#d97706", fg: "#92400e" },
  auto: { bg: "#ccfbf1", border: "#0d9488", fg: "#115e59" },
  choice: { bg: "#f1e8ff", border: "#8b5cf6", fg: "#5b21b6" },
  picture: { bg: "#dcfce7", border: "#10b981", fg: "#047857" },
  table: { bg: "#e0f2fe", border: "#0891b2", fg: "#155e75" },
};

function colorOf(f: FieldSchema) {
  if (f.smartType === "user_data") return COLORS.user;
  if (f.smartType === "innovation_data") return COLORS.innovation;
  if (f.smartType) return COLORS.auto;
  if (isPictureType(f.type)) return COLORS.picture;
  if (isChoiceType(f.type) || f.type === "select") return COLORS.choice;
  return COLORS.text;
}

/** Kiểu badge cho các biến do SuperDoc vẽ (span SDT inline mang data-sdt-tag). */
export function badgeCss(fields: FieldSchema[], selected?: string | null): string {
  // Quy tắc cơ bản cuối: ở dòng bị ảnh inline làm cao lên, SuperDoc đặt chữ trong một inline-block bị đẩy xuống
  // đáy dòng trong khi lớp bọc vẫn ở baseline strut, nên tô lớp bọc sẽ hiện một khung rỗng phía trên biến. Ở đó chỉ
  // text run bên trong mang badge.
  const base = `.kltn-v3-editor [data-sdt-tag^="kltn:"]:not([data-sdt-tag^="kltn:repeat:"]){border-radius:3px;box-shadow:inset 0 0 0 1px ${COLORS.text.border};background:${COLORS.text.bg};color:${COLORS.text.fg};}
.kltn-v3-editor [data-sdt-tag^="kltn:repeat:"]{background:transparent;color:inherit;box-shadow:none;outline:none!important;border:0!important;border-radius:0;}
.kltn-v3-editor .superdoc-structured-content-block[data-sdt-tag^="kltn:repeat:"] > .superdoc-structured-content-block__label{display:none;}
.kltn-v3-editor [data-sdt-tag^="kltn:repeat:"] > .superdoc-structured-content-inline__label{display:none;}
.kltn-v3-editor .superdoc-structured-content-inline[data-sdt-tag^="kltn:"]:not([data-sdt-tag^="kltn:repeat:"]) .superdoc-text-run{word-break:break-all;}
.kltn-v3-editor .superdoc-structured-content-inline[data-sdt-tag^="kltn:"] .superdoc-structured-content-inline__label{display:none;}
.kltn-v3-editor .superdoc-structured-content-inline[data-sdt-tag^="kltn:"]:has(> .superdoc-inline-text-group){background:transparent;box-shadow:none;}`;
  const rules = fieldEntries(fields).map(({ field: f, path }) => {
    if (f.type === "repeat") return "";
    const scope = path.includes(".")
      ? `.kltn-v3-editor [data-sdt-tag="kltn:repeat:${path.split(".")[0]}"]`
      : ".kltn-v3-editor";
    const c = f.type === "table" ? COLORS.table : colorOf(f);
    const sel =
      f.type === "table"
        ? `${scope} [data-sdt-tag^="kltn:${f.name}."]`
        : `${scope} [data-sdt-tag="kltn:${f.name}"],${scope} [data-sdt-tag^="kltn:${f.name}:"]`;
    const isSelected = path === selected;
    const ring = isSelected ? `,0 0 0 2px #f59e0b` : "";
    const rule = `${sel}{background:${c.bg};color:${c.fg};box-shadow:inset 0 0 0 1px ${c.border}${ring};}`;
    if (!isPictureType(f.type)) return rule;
    // Khung nổi được vẽ tách khỏi content control của nó: control còn lại trong dòng chỉ là điểm neo (rộng 0) và phải
    // ẩn, nếu không vòng viền của nó hiện thành một vạch lạ. Chính khung mang vòng viền.
    const anchor = `.kltn-v3-editor [data-sdt-tag="kltn:${f.name}"]:not(:has(img)){background:transparent;box-shadow:none;}`;
    const frame = isSelected
      ? `.kltn-v3-editor .superdoc-page img[alt$="[${f.name}]"]{outline:2px solid #f59e0b;outline-offset:1px;}`
      : "";
    return [rule, anchor, frame].join("\n");
  });
  return [base, ...rules].join("\n");
}

/** Ô chữ ký của trưởng đơn vị (ký sau khi Khoa duyệt, ở trang "Ký văn bản") — tác giả không điền. Cùng luật với BE UnitSignatureService. */
export function isUnitSignature(f: { type: string; signer?: { kind: string }; fillStep?: number }): boolean {
  return f.type === "signature" && (f.signer?.kind === "UNIT_ROLE" || (f.fillStep ?? 1) >= 2);
}
