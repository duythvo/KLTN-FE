import type { AnnualEvaluationRating } from "@/services/evaluation.types";

/** Mẫu 07 — Phiếu đánh giá, xếp loại chất lượng đơn vị (đúng file gốc docs/vienchuc/Bieumau/07…). */
export const MAU07_I = [
  "Nội bộ đoàn kết, gương mẫu chấp hành chủ trương, đường lối của Đảng, chính sách, pháp luật của Nhà nước, nội quy, quy định của Nhà trường",
  "Thực hiện tốt các quy định của nhà nước về thực hành tiết kiệm, chống lãng phí; phòng, chống tham nhũng. Thực hiện đúng và đầy đủ Quy chế Tổ chức và Hoạt động và các quy định, quy chế khác của Nhà trường.",
  "Tích cực tham gia vào các hoạt động của Nhà trường; thực hiện tốt công tác cải cách hành chính; thực hiện tốt việc “Học tập và làm theo tư tưởng, đạo đức, phong cách Hồ Chí Minh” để vận dụng vào các lĩnh vực công tác của đơn vị.",
  "Chấp hành tốt kỷ cương, kỷ luật, nâng cao hiệu quả thời gian làm việc",
  "Phối hợp tốt với các đơn vị có liên quan trong việc thực hiện chức trách, nhiệm vụ",
];
export const MAU07_II1: { level: string; score: number; text: string }[] = [
  { level: "1.1", score: 60, text: "100% VC, NLĐ hoàn thành nhiệm vụ trở lên; ≥ 70% hoàn thành tốt trở lên; có người hoàn thành xuất sắc" },
  { level: "1.2", score: 50, text: "100% hoàn thành nhiệm vụ trở lên; ≥ 60% hoàn thành tốt trở lên" },
  { level: "1.3", score: 30, text: "Có kỷ luật khiển trách hoặc có người không hoàn thành nhiệm vụ" },
  { level: "1.4", score: 0, text: "Có kỷ luật từ cảnh cáo trở lên" },
];
export const MAU07_II2: { level: string; score: number; text: string }[] = [
  { level: "2.1", score: 30, text: "Hoàn thành ≥ 100% chỉ tiêu, nhiệm vụ đúng tiến độ, bảo đảm chất lượng" },
  { level: "2.2", score: 25, text: "Hoàn thành 100% chỉ tiêu, ít nhất 70% đúng tiến độ, bảo đảm chất lượng" },
  { level: "2.3", score: 20, text: "Hoàn thành 100% chỉ tiêu, ít nhất 50% đúng tiến độ, bảo đảm chất lượng" },
  { level: "2.4", score: 15, text: "Hoàn thành 100% chỉ tiêu, nhiệm vụ được giao" },
  { level: "2.5", score: 0, text: "Hoàn thành dưới 100% chỉ tiêu, nhiệm vụ được giao" },
];

/** Giá trị đơn vị nhập (II.1 do hệ thống tính). Ô chưa nhập để chuỗi rỗng — không điền sẵn. */
export interface Mau07Input { i: string[]; ii2Level: string; ii3Count: string }
export const EMPTY_MAU07: Mau07Input = { i: ["", "", "", "", ""], ii2Level: "", ii3Count: "" };

const num = (v: string) => (v.trim() === "" ? null : Number(v));
export function mau07Totals(x: Mau07Input, ii1Score?: number | null) {
  const iScores = x.i.map(num);
  const ii2 = MAU07_II2.find((l) => l.level === x.ii2Level)?.score ?? null;
  const ii3 = num(x.ii3Count) == null ? null : Math.min(10, (num(x.ii3Count) as number) * 2);
  const totalI = iScores.every((v) => v != null) ? iScores.reduce((a, b) => a + (b as number), 0) : null;
  const totalII = ii1Score != null && ii2 != null && ii3 != null ? ii1Score + ii2 + ii3 : null;
  return { iScores, ii2, ii3, totalI, totalII };
}

export function mau07Valid(x: Mau07Input) {
  return x.i.every((v) => v.trim() !== "" && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 20)
    && MAU07_II2.some((l) => l.level === x.ii2Level)
    && x.ii3Count.trim() !== "" && Number.isInteger(Number(x.ii3Count)) && Number(x.ii3Count) >= 0 && Number(x.ii3Count) <= 5;
}

/** JSON lưu ở UnitEvaluation.criteriaScoresJson (backend kiểm tra khi nộp, ghi đè II.1). */
export function mau07Json(x: Mau07Input) {
  const o: Record<string, unknown> = { ii2Level: x.ii2Level || null, ii3Count: num(x.ii3Count) };
  x.i.forEach((v, k) => { o[`i${k + 1}`] = num(v); });
  return JSON.stringify(o);
}

export function parseMau07(json?: string | null): Mau07Input {
  try {
    const o = JSON.parse(json || "{}");
    const s = (v: unknown) => (v == null ? "" : String(v));
    return { i: [1, 2, 3, 4, 5].map((k) => s(o[`i${k}`])), ii2Level: s(o.ii2Level), ii3Count: s(o.ii3Count) };
  } catch {
    return EMPTY_MAU07;
  }
}

const RATING_BOX: AnnualEvaluationRating[] = ["HOAN_THANH_XUAT_SAC_NHIEM_VU", "HOAN_THANH_TOT_NHIEM_VU", "HOAN_THANH_NHIEM_VU", "KHONG_HOAN_THANH_NHIEM_VU"];
const str = (v: number | null | undefined) => (v == null ? "" : String(v));

/** Dữ liệu điền template Mẫu 07 (public/templates/07.Phieudanhgiadonvi_template.docx). */
export function buildMau07Data(x: Mau07Input, ii1: { level?: string | null; score?: number | null }, ctx: {
  departmentName: string; academicYear: string; rating?: AnnualEvaluationRating | null; signDate?: string;
}, school?: {
  /** Mẫu 07 Nhà trường chấm (UnitEvaluation.schoolCriteriaJson, gồm notes). */
  criteriaJson?: string | null; rating?: AnnualEvaluationRating | string | null;
  /** Quyết định đã ký: chữ ký + tên + ngày (chưa ký → để trống). */
  signature?: string; signerName?: string; signDate?: string;
}) {
  const t = mau07Totals(x, ii1.score);
  const d = ctx.signDate ? new Date(ctx.signDate) : null;
  const ok = d && !isNaN(d.getTime());
  const data: Record<string, string> = {
    departmentName: ctx.departmentName, academicYear: ctx.academicYear,
    totalI: str(t.totalI), totalII: str(t.totalII),
    ii1: str(ii1.score), ii2: str(t.ii2), ii3: str(t.ii3),
    signDay: ok ? String(d!.getDate()).padStart(2, "0") : "", signMonth: ok ? String(d!.getMonth() + 1).padStart(2, "0") : "",
    signYear: ok ? String(d!.getFullYear()) : "",
  };
  t.iScores.forEach((v, k) => { data[`i${k + 1}`] = str(v); });
  MAU07_II1.forEach((l) => { data[`ii1_${l.level.slice(2)}`] = l.level === ii1.level ? str(l.score) : ""; });
  MAU07_II2.forEach((l) => { data[`ii2_${l.level.slice(2)}`] = l.level === x.ii2Level ? str(l.score) : ""; });
  RATING_BOX.forEach((r, k) => { data[`cb${k + 1}`] = ctx.rating === r ? "☒" : "□"; });

  // Phần Nhà trường: chỉ điền khi đã ký ban hành; chưa có → ô trống / "□"
  const signed = !!school?.signature && !!school.criteriaJson;
  const sx = signed ? parseMau07(school!.criteriaJson) : null;
  const st = sx ? mau07Totals(sx, ii1.score) : null;
  let notes: Record<string, string> = {};
  try { notes = signed ? JSON.parse(school!.criteriaJson || "{}").notes ?? {} : {}; } catch { notes = {}; }
  const sd = signed && school!.signDate ? new Date(school!.signDate) : null;
  const sok = sd && !isNaN(sd.getTime());
  const keys = ["totalI", "totalII", "ii1", "ii2", "ii3", "i1", "i2", "i3", "i4", "i5",
    ...MAU07_II1.map((l) => `ii1_${l.level.slice(2)}`), ...MAU07_II2.map((l) => `ii2_${l.level.slice(2)}`)];
  keys.forEach((k) => { data[`s${k}`] = ""; });
  if (sx && st) {
    data.stotalI = str(st.totalI); data.stotalII = str(st.totalII); data.sii1 = str(ii1.score); data.sii2 = str(st.ii2); data.sii3 = str(st.ii3);
    st.iScores.forEach((v, k) => { data[`si${k + 1}`] = str(v); });
    MAU07_II1.forEach((l) => { data[`sii1_${l.level.slice(2)}`] = l.level === ii1.level ? str(l.score) : ""; });
    MAU07_II2.forEach((l) => { data[`sii2_${l.level.slice(2)}`] = l.level === sx.ii2Level ? str(l.score) : ""; });
  }
  ["i1", "i2", "i3", "i4", "i5", "ii1", "ii2", "ii3"].forEach((k) => { data[`n${k}`] = signed ? notes[k] ?? "" : ""; });
  RATING_BOX.forEach((r, k) => { data[`scb${k + 1}`] = signed && school!.rating === r ? "☒" : "□"; });
  data.schoolSignDay = sok ? String(sd!.getDate()).padStart(2, "0") : ".....";
  data.schoolSignMonth = sok ? String(sd!.getMonth() + 1).padStart(2, "0") : ".....";
  data.schoolSignYear = sok ? String(sd!.getFullYear()) : "20…";
  data.schoolSignature = signed ? school!.signature! : "";
  data.schoolSignerName = signed ? school!.signerName ?? "" : "";
  return data;
}
