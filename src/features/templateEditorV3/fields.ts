import { inferType } from "@/lib/docx-scan/infer";
import { uniqueName, variableKey } from "@/lib/docx-scan/markers";
import type { FieldSchema, MarkerFieldType } from "@/services/formTemplate.types";
import type { PlacedVariable } from "./adapter";
import type { V3TableAnalysis } from "./api";

export const TYPE_LABELS: Record<MarkerFieldType, string> = {
  text: "Văn bản", textarea: "Đoạn văn", date: "Ngày", number: "Số", currency: "Tiền", tel: "Điện thoại",
  email: "Email", idNumber: "CCCD/CMND", select: "Danh sách chọn", radio: "Chọn một", checkbox: "Đánh dấu",
  signature: "Chữ ký", table: "Bảng", image: "Hình ảnh", file: "Tệp đính kèm",
};

/** Types a swept text variable may take (pictures, tables and choices have dedicated tools). */
export const TEXT_TYPES: MarkerFieldType[] = ["text", "textarea", "date", "number", "currency", "tel", "email", "idNumber", "select"];
export const COLUMN_TYPES: MarkerFieldType[] = ["text", "textarea", "date", "number", "currency", "tel", "email", "idNumber"];

export function isPictureType(type: MarkerFieldType) {
  return type === "signature" || type === "image";
}
export function isChoiceType(type: MarkerFieldType) {
  return type === "radio" || type === "checkbox";
}

export function cleanLabel(text: string) {
  return text.replace(/\s+/g, " ").replace(/^[\d.)\-–•\s]+/, "").replace(/[:：.…\s]+$/, "").trim();
}

export function suggestField(selected: string, used: Iterable<string>): FieldSchema {
  const label = cleanLabel(selected) || selected.trim();
  const inferred = inferType(label);
  const type: MarkerFieldType = TEXT_TYPES.includes(inferred) ? inferred : "text";
  return { name: uniqueName(variableKey(label), new Set(used)), label, type, required: false, confidence: 1 };
}

export function tableField(table: V3TableAnalysis, key: string, columns: { key: string; label: string }[], previous?: FieldSchema): FieldSchema {
  const old = new Map((previous?.columns ?? []).map((c) => [c.name, c]));
  return {
    name: key,
    label: previous?.label ?? `Bảng ${table.index + 1}`,
    type: "table",
    required: previous?.required ?? false,
    confidence: 1,
    // a column already configured keeps its type / required / format; only its label follows the scan panel
    columns: columns.map((c) => {
      const before = old.get(c.key);
      return before ? { ...before, label: c.label || before.label } : { name: c.key, label: c.label || c.key, type: "text", confidence: 1 };
    }),
  };
}

export interface Reconciled {
  fields: FieldSchema[];
  /** configured fields that are not (or no longer) in the document */
  unplaced: string[];
}

/**
 * The DOCX is the source of truth for WHERE variables are; `fields` holds HOW they behave.
 * Adds configuration for controls that appeared (undo, paste, table scan) and reports fields that vanished.
 */
export function reconcile(fields: FieldSchema[], placed: PlacedVariable[]): Reconciled {
  const byName = new Map(fields.map((f) => [f.name, f]));
  const next = [...fields];
  const add = (f: FieldSchema) => {
    byName.set(f.name, f);
    next.push(f);
  };
  for (const p of placed) {
    if (p.kind === "scalar" && !byName.has(p.key)) {
      const type: MarkerFieldType = p.controlType === "date" ? "date" : p.controlType === "checkbox" ? "checkbox" : "text";
      add({ name: p.key, label: p.alias || p.key, type, required: false, confidence: 1 });
    }
    if (p.kind === "option") {
      const f = byName.get(p.key);
      const option = p.option ?? "";
      const optionLabel = (p.alias ?? "").split(": ").slice(1).join(": ") || option;
      if (!f) add({ name: p.key, label: (p.alias ?? p.key).split(": ")[0], type: "radio", options: [optionLabel], optionKeys: [option], confidence: 1 });
      else if (!(f.optionKeys ?? []).includes(option)) {
        const updated = { ...f, options: [...(f.options ?? []), optionLabel], optionKeys: [...(f.optionKeys ?? []), option] };
        next[next.indexOf(f)] = updated;
        byName.set(f.name, updated);
      }
    }
    if (p.kind === "table" && p.tableKey && !byName.has(p.tableKey)) {
      const columns = placed.filter((c) => c.kind === "column" && c.tableKey === p.tableKey)
        .map((c) => ({ name: c.key, label: c.alias || c.key, type: "text" as MarkerFieldType, confidence: 1 }));
      add({ name: p.tableKey, label: p.alias || p.tableKey, type: "table", columns, confidence: 1 });
    }
  }
  const present = new Set(placed.flatMap((p) => (p.kind === "table" ? [p.tableKey ?? ""] : p.kind === "column" ? [] : [p.key])));
  return { fields: next, unplaced: next.filter((f) => !present.has(f.name)).map((f) => f.name) };
}

const COLORS: Record<"text" | "choice" | "picture" | "table" | "user" | "innovation" | "auto", { bg: string; border: string; fg: string }> = {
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

/** Badge styling for variables painted by SuperDoc (inline SDT spans carry data-sdt-tag). */
export function badgeCss(fields: FieldSchema[], selected?: string | null): string {
  // Last base rule: in a line made taller by an inline picture SuperDoc puts the text in an inline-block pushed to
  // the bottom of the line while the wrapper stays on the baseline strut, so painting the wrapper showed an empty
  // box above the variable. There only the text run inside carries the badge.
  const base = `.kltn-v3-editor [data-sdt-tag^="kltn:"]{border-radius:3px;box-shadow:inset 0 0 0 1px ${COLORS.text.border};background:${COLORS.text.bg};color:${COLORS.text.fg};}
.kltn-v3-editor .superdoc-structured-content-inline[data-sdt-tag^="kltn:"] .superdoc-text-run{word-break:break-all;}
.kltn-v3-editor .superdoc-structured-content-inline[data-sdt-tag^="kltn:"] .superdoc-structured-content-inline__label{display:none;}
.kltn-v3-editor .superdoc-structured-content-inline[data-sdt-tag^="kltn:"]:has(> .superdoc-inline-text-group){background:transparent;box-shadow:none;}`;
  const rules = fields.map((f) => {
    const c = f.type === "table" ? COLORS.table : colorOf(f);
    const sel = f.type === "table" ? `[data-sdt-tag^="kltn:${f.name}."]` : `[data-sdt-tag="kltn:${f.name}"],.kltn-v3-editor [data-sdt-tag^="kltn:${f.name}:"]`;
    const isSelected = f.name === selected;
    const ring = isSelected ? `,0 0 0 2px #f59e0b` : "";
    const rule = `.kltn-v3-editor ${sel}{background:${c.bg};color:${c.fg};box-shadow:inset 0 0 0 1px ${c.border}${ring};}`;
    if (!isPictureType(f.type)) return rule;
    // A floating frame is painted apart from its content control: the control left in the line is only the anchor
    // (zero width) and must stay invisible, else its ring shows as a stray bar. The frame itself carries the ring.
    const anchor = `.kltn-v3-editor [data-sdt-tag="kltn:${f.name}"]:not(:has(img)){background:transparent;box-shadow:none;}`;
    const frame = isSelected ? `.kltn-v3-editor .superdoc-page img[alt$="[${f.name}]"]{outline:2px solid #f59e0b;outline-offset:1px;}` : "";
    return [rule, anchor, frame].join("\n");
  });
  return [base, ...rules].join("\n");
}
