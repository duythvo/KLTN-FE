import type { Marker, SourceBinding } from "./types";

export const FIELD_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const COLUMN_NAME = /^[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*$/;

export function slug(label: string): string {
  const name = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d")
    .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const safe = !name ? "field" : /^\d/.test(name) ? `field_${name}` : name;
  return safe.slice(0, 64).replace(/_+$/, "");
}
/**
 * Engine v3 variable key: accent-free, snake_case, at most `maxWords` words.
 * "Biến này dài quá trời đấy" → "bien_nay_dai_qua". Mirrors KLTN-BE VariableKeys.slug.
 */
export function variableKey(label: string, maxWords = 4): string {
  const words = label.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d")
    .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, Math.max(1, maxWords));
  const key = words.join("_") || "bien";
  return /^\d/.test(key) ? `field_${key}` : key;
}
export function uniqueName(base: string, used: Set<string>): string {
  let name = base;
  let suffix = 2;
  while (used.has(name)) {
    const end = `_${suffix++}`;
    name = base.slice(0, 64 - end.length).replace(/_+$/, "") + end;
  }
  used.add(name);
  return name;
}

export function parseMarkers(text: string): Marker[] {
  const result: Marker[] = [];
  for (const match of text.matchAll(/\{\{([^{}]+)\}\}/g)) {
    const body = match[1];
    const pieces = body.split(":");
    let name = body;
    let kind: Marker["kind"] = "value";
    let option: string | undefined;
    let datePart: Marker["datePart"];
    if (pieces.length > 1) {
      name = pieces[1];
      if (pieces[0] === "sig" && pieces.length === 2) kind = "signature";
      else if (pieces[0] === "check" && (pieces.length === 2 || pieces.length === 3)) { kind = "check"; option = pieces[2]; }
      else if (pieces[0] === "date" && pieces.length === 3 && ["day", "month", "year"].includes(pieces[2])) { kind = "date"; datePart = pieces[2] as Marker["datePart"]; }
      else if (pieces[0] === "#table" && pieces.length === 2) kind = "tableStart";
      else if (pieces[0] === "/table" && pieces.length === 2) kind = "tableEnd";
      else throw new Error(`Marker không được hỗ trợ: ${match[0]}`);
    }
    const column = kind === "value" && COLUMN_NAME.test(name) ? name.split(".")[1] : undefined;
    if (column) name = name.split(".")[0];
    if (!FIELD_NAME.test(name) || (option !== undefined && !FIELD_NAME.test(option))) throw new Error(`Tên marker không hợp lệ: ${match[0]}`);
    result.push({ raw: match[0], name, kind, option, datePart, column, from: match.index!, to: match.index! + match[0].length });
  }
  const remaining = text.replace(/\{\{([^{}]+)\}\}/g, "");
  if (remaining.includes("{{") || remaining.includes("}}")) throw new Error("Marker chưa đóng hoặc có dấu ngoặc không hợp lệ.");
  return result;
}

export function markerFor(name: string, binding: SourceBinding): string {
  if (!FIELD_NAME.test(name)) throw new Error(`Tên biến không hợp lệ: ${name}`);
  switch (binding.markerKind) {
    case "signature": return `{{sig:${name}}}`;
    case "check": return `{{check:${name}${binding.option ? ":" + binding.option : ""}}}`;
    case "date": return `{{date:${name}:${binding.datePart}}}`;
    case "tableStart": return `{{#table:${name}}}`;
    case "tableEnd": return `{{/table:${name}}}`;
    default: return `{{${name}${binding.column ? "." + binding.column : ""}}}`;
  }
}
