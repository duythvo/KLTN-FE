import * as XLSX from "xlsx";

export interface StaffEvaluationRow {
  stt: number;
  personalId: string;
  fullName: string;
  departmentName: string;
  position: string;
  rating: string; // HOAN_THANH_XUAT_SAC_NHIEM_VU, HOAN_THANH_TOT_NHIEM_VU, etc.
  note?: string;
}

/** Nomination row passed to the Mẫu 03 Excel buffer used in the CV 882 ZIP package */
export interface EmulationNominationExportItem {
  personalId?: string;
  userFullName?: string;
  fullName?: string;
  awardTitle?: string;
  unitRating?: string;
  isRecommended?: boolean;
  votePercentage?: number;
  note?: string;
}

export interface EmulationNominationRow {
  stt: number;
  personalId: string;
  fullName: string;
  gender?: string; // "Ông" | "Bà"
  isLdtt: boolean;
  isCstdcs: boolean;
  votePercentage?: number;
  note?: string;
}

/** Khóa gộp một cá nhân: mã nhân sự, nếu thiếu thì họ tên. */
const personKey = (personalId?: string, fullName?: string) => (personalId || "").trim() || `name:${(fullName || "").trim()}`;

/**
 * Mẫu 03 có cột LĐTT và CSTĐCS riêng nên mỗi cá nhân chỉ một dòng: người được đề xuất cả hai danh hiệu
 * (hai bản ghi đề cử) được gộp và đánh dấu cả hai cột.
 */
export function mergeNominationRowsByPerson(rows: EmulationNominationRow[]): EmulationNominationRow[] {
  const byPerson = new Map<string, EmulationNominationRow>();
  for (const r of rows) {
    const key = personKey(r.personalId, r.fullName);
    const prev = byPerson.get(key);
    if (!prev) {
      byPerson.set(key, { ...r });
      continue;
    }
    prev.isLdtt = prev.isLdtt || r.isLdtt;
    prev.isCstdcs = prev.isCstdcs || r.isCstdcs;
    // tỷ lệ phiếu ghi chú là phiếu bầu CSTĐCS
    if (r.isCstdcs && r.votePercentage != null) prev.votePercentage = r.votePercentage;
    if (r.note && r.note !== prev.note) prev.note = prev.note ? `${prev.note}; ${r.note}` : r.note;
  }
  return [...byPerson.values()].map((r, i) => ({ ...r, stt: i + 1 }));
}

/**
 * Xuất file Excel Mẫu số 04: BẢNG TỔNG HỢP ĐÁNH GIÁ, XẾP LOẠI CHẤT LƯỢNG VIÊN CHỨC VÀ NGƯỜI LAO ĐỘNG
 */
export function exportMau04BangTongHopExcel(
  departmentName: string,
  academicYear: string,
  staffList: StaffEvaluationRow[],
  fileName?: string
): void {
  const wb = XLSX.utils.book_new();

  const data: (string | number)[][] = [
    ["", "", "", "", "", "", "", "", "", "Mẫu số 04"],
    ["TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP TP. HỒ CHÍ MINH", "", "", "", "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"],
    [`Đơn vị: ${departmentName}`, "", "", "", "Độc lập - Tự do - Hạnh Phúc"],
    [""],
    ["BẢNG TỔNG HỢP ĐÁNH GIÁ, XẾP LOẠI CHẤT LƯỢNG"],
    [`VIÊN CHỨC VÀ NGƯỜI LAO ĐỘNG NĂM HỌC ${academicYear}`],
    [""],
    [
      "STT",
      "Mã nhân sự",
      "Họ và tên",
      "Đơn vị",
      "Chức vụ/chức danh",
      "Hoàn thành xuất sắc nhiệm vụ",
      "Hoàn thành tốt nhiệm vụ",
      "Hoàn thành nhiệm vụ",
      "Không hoàn thành nhiệm vụ",
      "Ghi chú",
    ],
  ];

  staffList.forEach((s, idx) => {
    const isXs = s.rating === "HOAN_THANH_XUAT_SAC_NHIEM_VU" ? "X" : "";
    const isTot = s.rating === "HOAN_THANH_TOT_NHIEM_VU" ? "X" : "";
    const isHt = s.rating === "HOAN_THANH_NHIEM_VU" ? "X" : "";
    const isKht = s.rating === "KHONG_HOAN_THANH_NHIEM_VU" ? "X" : "";

    data.push([
      idx + 1,
      s.personalId || "",
      s.fullName || "",
      s.departmentName || departmentName,
      s.position || "Giảng viên",
      isXs,
      isTot,
      isHt,
      isKht,
      s.note || "",
    ]);
  });

  // Dòng chữ ký cuối bảng
  data.push([""]);
  data.push([""]);
  data.push([
    "",
    "",
    "",
    "",
    "",
    "",
    `TP. Hồ Chí Minh, ngày ${new Date().getDate()} tháng ${new Date().getMonth() + 1} năm ${new Date().getFullYear()}`,
  ]);
  data.push(["", "", "", "", "", "", "TRƯỞNG ĐƠN VỊ"]);
  data.push(["", "", "", "", "", "", "(Ký và ghi rõ họ tên)"]);

  const ws = XLSX.utils.aoa_to_sheet(data);

  // Set column widths
  ws["!cols"] = [
    { wch: 6 },  // STT
    { wch: 14 }, // Mã nhân sự
    { wch: 25 }, // Họ tên
    { wch: 25 }, // Đơn vị
    { wch: 20 }, // Chức vụ
    { wch: 18 }, // Xuất sắc
    { wch: 18 }, // Tốt
    { wch: 18 }, // Hoàn thành
    { wch: 18 }, // Không HT
    { wch: 20 }, // Ghi chú
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  const finalName = fileName || `04_Bang_tong_hop_danh_gia_${departmentName.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`;
  XLSX.writeFile(wb, finalName);
}

/**
 * Xuất file Excel Mẫu số 03: TỔNG HỢP DANH SÁCH ĐỀ NGHỊ KHEN THƯỞNG NĂM HỌC
 */
export function exportMau03TongHopKhenThuongExcel(
  departmentName: string,
  academicYear: string,
  nominations: EmulationNominationRow[],
  unitTitleProposed: string,
  fileName?: string
): void {
  const wb = XLSX.utils.book_new();

  const isUnitLdtt = unitTitleProposed === "TITLE_LDTT_TT" || unitTitleProposed.includes("tiên tiến");
  const isUnitLdxs = unitTitleProposed === "TITLE_LDXS_TT" || unitTitleProposed.includes("xuất sắc");

  const data: (string | number)[][] = [
    ["TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP TP. HỒ CHÍ MINH", "", "", "", "", "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"],
    [`TÊN ĐƠN VỊ: ${departmentName}`, "", "", "", "", "Độc lập – Tự do – Hạnh phúc"],
    [""],
    ["", "", "TỔNG HỢP DANH SÁCH ĐỀ NGHỊ KHEN THƯỞNG"],
    ["", "", `Năm học ${academicYear}`],
    [""],
    ["1. Danh sách cá nhân"],
    [
      "STT",
      "Mã nhân sự",
      "Họ và tên",
      "Phái",
      "LĐTT",
      "CSTĐCS",
      "Bằng khen Bộ Công Thương",
      "CSTĐ Bộ Công Thương",
      "Bằng khen Thủ tướng",
      "Chiến sĩ thi đua toàn quốc",
      "Huân chương",
      "Ghi chú",
    ],
  ];

  mergeNominationRowsByPerson(nominations).forEach((nom, idx) => {
    data.push([
      idx + 1,
      nom.personalId || "",
      nom.fullName || "",
      nom.gender || "Ông",
      nom.isLdtt ? "X" : "",
      nom.isCstdcs ? "X" : "",
      "",
      "",
      "",
      "",
      "",
      nom.votePercentage ? `Phiếu CSTĐCS: ${nom.votePercentage.toFixed(1)}%` : nom.note || "",
    ]);
  });

  data.push([""]);
  data.push(["2. Danh hiệu tập thể"]);
  data.push(["", 1, "Tập thể “Lao động tiên tiến”", isUnitLdtt ? "X" : ""]);
  data.push(["", 2, "Tập thể “Lao động xuất sắc”", isUnitLdxs ? "X" : ""]);
  data.push(["", 3, "Bằng khen Bộ Công Thương", ""]);
  data.push(["", 4, "Bằng khen Thủ tướng Chính phủ", ""]);

  data.push([""]);
  data.push([
    "",
    "",
    "",
    "",
    "",
    "",
    `TP. Hồ Chí Minh, ngày ${new Date().getDate()} tháng ${new Date().getMonth() + 1} năm ${new Date().getFullYear()}`,
  ]);
  data.push(["", "", "", "", "", "", "TRƯỞNG ĐƠN VỊ"]);
  data.push(["", "", "", "", "", "", "(Ký và đóng dấu)"]);

  const ws = XLSX.utils.aoa_to_sheet(data);

  ws["!cols"] = [
    { wch: 6 },  // STT
    { wch: 14 }, // Mã nhân sự
    { wch: 25 }, // Họ tên
    { wch: 8 },  // Phái
    { wch: 10 }, // LĐTT
    { wch: 12 }, // CSTĐCS
    { wch: 22 }, // BK Bộ
    { wch: 20 }, // CSTĐ Bộ
    { wch: 20 }, // BK Thủ tướng
    { wch: 22 }, // CSTĐ Toàn quốc
    { wch: 15 }, // Huân chương
    { wch: 25 }, // Ghi chú
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Mẫu 3");
  const finalName =
    fileName || `03_Tong_hop_danh_sach_khen_thuong_${departmentName.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`;
  XLSX.writeFile(wb, finalName);
}

/**
 * Sinh Buffer dữ liệu file Excel Mẫu 03 phục vụ đóng gói ZIP
 */
export function generateMau03TongHopKhenThuongExcelBuffer(
  departmentName: string,
  academicYear: string,
  nominations: EmulationNominationExportItem[],
  unitTitleProposed?: string
): Uint8Array {
  const wb = XLSX.utils.book_new();

  const data: (string | number)[][] = [
    ["ĐƠN VỊ: " + departmentName.toUpperCase()],
    ["TỔNG HỢP DANH SÁCH ĐỀ NGHỊ KHEN THƯỞNG NĂM HỌC " + academicYear],
    [""],
    [
      "STT",
      "Mã nhân sự",
      "Họ và tên",
      "Phái",
      "Danh hiệu thi đua cá nhân",
      "",
      "Hình thức khen thưởng",
      "",
      "",
      "",
      "",
      "Ghi chú",
    ],
    [
      "",
      "",
      "",
      "",
      "LĐTT",
      "CSTĐCS",
      "Bằng khen Bộ",
      "CSTĐ cấp Bộ",
      "Bằng khen TTCP",
      "CSTĐ toàn quốc",
      "Huân chương",
      "",
    ],
    ["A", "DANH HIỆU THI ĐUA TẬP THỂ"],
    [
      "1",
      "",
      departmentName,
      "",
      unitTitleProposed?.includes("LDTT") || unitTitleProposed?.toLowerCase().includes("tiên tiến") ? "x" : "",
      unitTitleProposed?.includes("LDXS") || unitTitleProposed?.toLowerCase().includes("xuất sắc") ? "x (Lao động xuất sắc)" : "",
      "",
      "",
      "",
      "",
      "",
      unitTitleProposed || "",
    ],
    ["B", "DANH HIỆU THI ĐUA CÁ NHÂN"],
  ];

  // Một dòng cho mỗi cá nhân (gộp các đề cử LĐTT + CSTĐCS của cùng người)
  const people = new Map<string, { nom: EmulationNominationExportItem; isLdtt: boolean; isCstdcs: boolean }>();
  nominations.forEach((nom) => {
    const isLdtt =
      !!nom.awardTitle?.includes("LDTT") ||
      !!nom.awardTitle?.includes("LĐTT") ||
      nom.unitRating === "HOAN_THANH_TOT_NHIEM_VU" ||
      nom.unitRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU";
    const isCstdcs =
      (!!nom.awardTitle?.includes("CSTD") || !!nom.awardTitle?.includes("CSTĐCS")) &&
      (nom.votePercentage ?? 100) >= 70;
    const key = personKey(nom.personalId, nom.userFullName || nom.fullName);
    const prev = people.get(key);
    if (prev) {
      prev.isLdtt = prev.isLdtt || isLdtt;
      prev.isCstdcs = prev.isCstdcs || isCstdcs;
    } else {
      people.set(key, { nom, isLdtt, isCstdcs });
    }
  });

  [...people.values()].forEach(({ nom, isLdtt, isCstdcs }, index) => {
    data.push([
      index + 1,
      nom.personalId || "",
      nom.userFullName || nom.fullName || "",
      "",
      isLdtt ? "x" : "",
      isCstdcs ? "x" : "",
      "",
      "",
      "",
      "",
      "",
      nom.note || "",
    ]);
  });

  data.push([""]);
  data.push([
    "",
    "",
    "",
    "",
    "",
    "",
    `TP. Hồ Chí Minh, ngày ${new Date().getDate()} tháng ${new Date().getMonth() + 1} năm ${new Date().getFullYear()}`,
  ]);
  data.push(["", "", "", "", "", "", "TRƯỞNG ĐƠN VỊ"]);
  data.push(["", "", "", "", "", "", "(Ký và đóng dấu)"]);

  const ws = XLSX.utils.aoa_to_sheet(data);

  ws["!cols"] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 25 },
    { wch: 8 },
    { wch: 10 },
    { wch: 12 },
    { wch: 22 },
    { wch: 20 },
    { wch: 20 },
    { wch: 22 },
    { wch: 15 },
    { wch: 25 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Mẫu 3");
  return XLSX.write(wb, { bookType: "xlsx", type: "array" });
}

