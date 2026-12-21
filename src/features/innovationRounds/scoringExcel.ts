import type { ScoringCriteriaRequest } from "@/services/innovationRound.types";

/**
 * Nhập / xuất bộ tiêu chí chấm điểm bằng Excel (QLKH nhập bộ điểm mỗi năm).
 * Mỗi dòng có "Tiêu chí" là một tiêu chí cha; các dòng ngay sau, cột "Tiêu chí" để trống và có "Mục con / Mức",
 * là mục con (chế độ SUM: cộng điểm) hoặc mức đánh giá (chế độ LEVEL: chọn một mức).
 */
export const SCORING_SHEET = "Tieu chi";
const HEADER = ["Tiêu chí", "Mục con / Mức", "Điểm tối đa", "Chế độ (SUM/LEVEL)"];

const EXAMPLE: ScoringCriteriaRequest[] = [
  {
    name: "Tính mới, tính sáng tạo",
    maxScore: 30,
    scoringMode: "LEVEL",
    subCriteriaRequests: [
      { name: "Hoàn toàn mới", maxScore: 30 },
      { name: "Cải tiến đáng kể", maxScore: 20 },
      { name: "Cải tiến nhỏ", maxScore: 10 },
    ],
  },
  {
    name: "Khả năng áp dụng",
    maxScore: 40,
    scoringMode: "SUM",
    subCriteriaRequests: [
      { name: "Phạm vi áp dụng", maxScore: 20 },
      { name: "Mức độ áp dụng thực tế", maxScore: 20 },
    ],
  },
  { name: "Hiệu quả mang lại", maxScore: 30, scoringMode: "SUM", subCriteriaRequests: [] },
];

/** Tải file Excel mẫu cho bộ tiêu chí (điền sẵn bộ đang nhập hoặc ví dụ). */
export async function downloadScoringTemplate(current?: ScoringCriteriaRequest[]) {
  const XLSX = await import("xlsx");
  const criteria = current?.length ? current : EXAMPLE;
  const rows: (string | number)[][] = [HEADER];
  for (const c of criteria) {
    rows.push([c.name, "", c.maxScore, c.scoringMode ?? "SUM"]);
    for (const s of c.subCriteriaRequests ?? []) rows.push(["", s.name, s.maxScore, ""]);
  }
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = [{ wch: 40 }, { wch: 40 }, { wch: 12 }, { wch: 18 }];
  const guide = XLSX.utils.aoa_to_sheet([
    ["Hướng dẫn nhập bộ tiêu chí chấm điểm"],
    ["1. Dòng có cột “Tiêu chí” là tiêu chí cha; tổng điểm tối đa các tiêu chí cha phải bằng 100."],
    ["2. Các dòng ngay dưới, để trống cột “Tiêu chí” và điền “Mục con / Mức”, thuộc tiêu chí cha phía trên."],
    ["3. Chế độ SUM: hội đồng chấm từng mục con, hệ thống tự cộng (tổng mục con ≤ điểm tiêu chí cha)."],
    ["4. Chế độ LEVEL: hội đồng chọn một mức; mức cao nhất phải bằng điểm tối đa tiêu chí cha."],
    ["5. Điểm là số nguyên. Tiêu chí SUM không có mục con thì hội đồng chấm trực tiếp điểm tiêu chí cha."],
  ]);
  guide["!cols"] = [{ wch: 110 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, SCORING_SHEET);
  XLSX.utils.book_append_sheet(book, guide, "Huong dan");
  XLSX.writeFile(book, "bo_tieu_chi_cham_diem.xlsx");
}

/** Kết quả đọc bộ tiêu chí từ Excel: tiêu chí và các lỗi. */
export interface ParsedCriteria {
  criteria: ScoringCriteriaRequest[];
  problems: string[];
}

/** Đọc bộ tiêu chí từ file Excel theo mẫu. */
export async function parseScoringExcel(file: File): Promise<ParsedCriteria> {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer());
  const sheet = book.Sheets[SCORING_SHEET] ?? book.Sheets[book.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: null,
  });
  const criteria: ScoringCriteriaRequest[] = [];
  const problems: string[] = [];
  const text = (v: unknown) => (v == null ? "" : String(v).trim());
  rows.slice(1).forEach((row, index) => {
    const line = index + 2;
    const parent = text(row[0]),
      child = text(row[1]);
    const raw = text(row[2]);
    if (!parent && !child && !raw) return;
    const score = Number(raw);
    if (!Number.isInteger(score) || score < 0 || score > 100) {
      problems.push(`Dòng ${line}: điểm tối đa phải là số nguyên 0–100.`);
      return;
    }
    if (parent) {
      const mode = text(row[3]).toUpperCase();
      if (mode && mode !== "SUM" && mode !== "LEVEL") problems.push(`Dòng ${line}: chế độ phải là SUM hoặc LEVEL.`);
      criteria.push({
        name: parent,
        maxScore: score,
        scoringMode: mode === "LEVEL" ? "LEVEL" : "SUM",
        subCriteriaRequests: [],
      });
    } else if (!criteria.length) {
      problems.push(`Dòng ${line}: mục con “${child}” chưa có tiêu chí cha phía trên.`);
    } else {
      criteria[criteria.length - 1].subCriteriaRequests!.push({ name: child, maxScore: score });
    }
  });
  if (!criteria.length) problems.push("File không có tiêu chí nào (xem sheet “Huong dan”).");
  const total = criteria.reduce((sum, c) => sum + c.maxScore, 0);
  if (criteria.length && total !== 100) problems.push(`Tổng điểm các tiêu chí cha là ${total}, phải bằng 100.`);
  for (const c of criteria) {
    const subs = c.subCriteriaRequests ?? [];
    if (c.scoringMode === "LEVEL" && !subs.length) problems.push(`“${c.name}”: chế độ LEVEL cần ít nhất một mức.`);
    if (c.scoringMode === "LEVEL" && subs.length && Math.max(...subs.map((s) => s.maxScore)) !== c.maxScore)
      problems.push(`“${c.name}”: mức cao nhất phải bằng ${c.maxScore} điểm.`);
    if (c.scoringMode === "SUM" && subs.reduce((s, x) => s + x.maxScore, 0) > c.maxScore)
      problems.push(`“${c.name}”: tổng điểm mục con vượt ${c.maxScore}.`);
  }
  return { criteria, problems };
}
