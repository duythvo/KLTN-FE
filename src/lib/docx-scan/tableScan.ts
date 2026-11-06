import type { FieldCandidate, LoadedDocx, SourceBinding } from "./types";
import type { FieldSchema, MarkerFieldType } from "../../services/formTemplate.types";
import { descendants, elementPath, isW, paragraphText } from "./xml";
import { inferType } from "./infer";
import { slug } from "./markers";

export function cleanColumnNameAndType(rawLabel: string, colIdx: number): { colName: string; cleanLabel: string; type: MarkerFieldType } {
  // Remove trailing dots, notes like (ghi rõ...), (nếu có), (hoặc...)
  let clean = rawLabel
    .replace(/\.{2,}/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[%]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const lower = clean.toLowerCase();

  // Date detection: "ngày, tháng, năm" -> 1 single date variable
  if ((lower.includes("ngày") && lower.includes("tháng")) || lower.includes("năm sinh") || lower.includes("ngày sinh")) {
    return {
      colName: "ngay_sinh",
      cleanLabel: "Ngày tháng năm sinh",
      type: "date",
    };
  }

  // STT
  if (lower === "stt" || lower.includes("số tt") || lower.includes("thứ tự")) {
    return {
      colName: "stt",
      cleanLabel: "STT",
      type: "number",
    };
  }

  // Họ và tên
  if (lower.includes("họ và tên") || lower.includes("họ tên")) {
    return {
      colName: "ho_ten",
      cleanLabel: "Họ và tên",
      type: "text",
    };
  }

  // Nơi công tác
  if (lower.includes("nơi công tác") || lower.includes("công tác") || lower.includes("thường trú")) {
    return {
      colName: "noi_cong_tac",
      cleanLabel: "Nơi công tác",
      type: "text",
    };
  }

  // Tỷ lệ đóng góp
  if (lower.includes("tỷ lệ") && lower.includes("đóng góp")) {
    return {
      colName: "ty_le",
      cleanLabel: "Tỷ lệ đóng góp",
      type: "number",
    };
  }

  // Chức danh
  if (lower.includes("chức danh") || lower.includes("chức vụ")) {
    return {
      colName: "chuc_danh",
      cleanLabel: "Chức danh",
      type: "text",
    };
  }

  // Trình độ chuyên môn
  if (lower.includes("trình độ")) {
    return {
      colName: "trinh_do",
      cleanLabel: "Trình độ chuyên môn",
      type: "text",
    };
  }

  // General fallback: take up to 4 meaningful words
  const words = clean.split(/\s+/).filter(Boolean);
  const truncatedLabel = words.slice(0, 4).join(" ");
  const baseSlug = slug(truncatedLabel).split("_").filter(Boolean).slice(0, 4).join("_") || `cot_${colIdx + 1}`;

  return {
    colName: baseSlug,
    cleanLabel: truncatedLabel || `Cột ${colIdx + 1}`,
    type: inferType(clean) as MarkerFieldType,
  };
}

function getCellParagraphs(cell: Element) {
  return descendants(cell, "p")
    .filter(p => p.parentElement === cell || isW(p.parentElement as Element, "tc"))
    .map(el => ({
      element: el,
      path: elementPath(el),
      text: paragraphText(el).text,
    }));
}

/**
 * Scans a table in the LoadedDocx source and extracts a TABLE FieldCandidate.
 * Automatically numbers tables sequentially (bang_1, bang_2, ...) from top to bottom.
 */
export function scanTableAt(
  source: LoadedDocx,
  tableIndex: number,
  existingFields: FieldCandidate[]
): FieldCandidate | null {
  const allTables: { part: string; element: Element }[] = [];
  for (const [part, doc] of source.docs) {
    if (!part.includes("document")) continue;
    for (const tbl of descendants(doc.documentElement, "tbl")) {
      allTables.push({ part, element: tbl });
    }
  }

  const target = allTables[tableIndex];
  if (!target) return null;

  const { part, element: table } = target;
  const rows = Array.from(table.children).filter(e => isW(e, "tr"));
  if (rows.length < 1) return null;

  const headerCells = Array.from(rows[0].children).filter(e => isW(e, "tc"));
  if (headerCells.length === 0) return null;

  // Extract header labels
  const headers = headerCells.map((cell, i) => {
    const text = getCellParagraphs(cell).map(p => p.text).join(" ").trim();
    return text || `Cột ${i + 1}`;
  });

  // Determine prototype row (row 1 if available, otherwise row 0)
  const prototypeRow = rows[1] ?? rows[0];
  const prototypeCells = Array.from(prototypeRow.children).filter(e => isW(e, "tc"));
  const prototypePs = prototypeCells.map(cell => getCellParagraphs(cell)[0]).filter(Boolean);

  if (prototypePs.length !== headers.length) {
    return null;
  }

  // Count existing table fields to determine sequential number: 1, 2, 3, 4...
  const existingTableCount = existingFields.filter(f => f.field.type === "table").length;
  const tableNumber = existingTableCount + 1;
  const tableName = `bang_${tableNumber}`;
  const tableLabel = `Bảng ${tableNumber}`;

  // Existing column names across all fields to avoid naming collision
  const usedColumnNames = new Set<string>();
  for (const f of existingFields) {
    if (f.field.columns) {
      for (const col of f.field.columns) {
        usedColumnNames.add(col.name);
      }
    }
  }

  // Generate unique columns with clean 4-word names and single date fields
  const columns: FieldSchema[] = headers.map((rawHeader, idx) => {
    const { colName: baseColName, cleanLabel, type } = cleanColumnNameAndType(rawHeader, idx);
    let colName = baseColName;
    if (usedColumnNames.has(colName)) {
      colName = `${tableName}_${baseColName}`;
    }
    let suffix = 2;
    while (usedColumnNames.has(colName)) {
      colName = `${tableName}_${baseColName}_${suffix++}`;
    }
    usedColumnNames.add(colName);

    return {
      name: colName,
      label: cleanLabel,
      type: ["signature", "table", "file"].includes(type) ? "text" : type,
      confidence: 0.85,
    };
  });

  // Create bindings
  const bindings: SourceBinding[] = prototypePs.map((p, i) => ({
    part,
    paragraphPath: p.path,
    from: 0,
    to: p.text.length,
    expectedText: p.text,
    column: columns[i].name,
    markerKind: "value",
  }));

  // Add start and end table bindings
  bindings.push(
    {
      part,
      paragraphPath: prototypePs[0].path,
      from: 0,
      to: 0,
      expectedText: prototypePs[0].text,
      markerKind: "tableStart",
    },
    {
      part,
      paragraphPath: prototypePs[prototypePs.length - 1].path,
      from: prototypePs[prototypePs.length - 1].text.length,
      to: prototypePs[prototypePs.length - 1].text.length,
      expectedText: prototypePs[prototypePs.length - 1].text,
      markerKind: "tableEnd",
    }
  );

  const candidate: FieldCandidate = {
    id: `table_${tableName}_${Date.now()}`,
    field: {
      name: tableName,
      label: tableLabel,
      type: "table",
      columns,
      confidence: 0.9,
    },
    context: `Bảng ${tableNumber}: ${headers.slice(0, 3).join(", ")}...`,
    detector: "table",
    bindings,
    sourceHash: source.sourceHash,
    requiresConfirmation: false,
  };

  return candidate;
}
