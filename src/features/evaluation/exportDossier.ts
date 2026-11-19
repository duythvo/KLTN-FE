import { exportDocxWithData } from "@/lib/docxExportHelper";
import type { PersonalEvaluationResponseDto } from "@/services/evaluation.types";

/** The fields of a personal evaluation the Word forms need; the dossier page passes its unsaved state in this shape. */
export type DossierForExport = Pick<PersonalEvaluationResponseDto,
  "fullName" | "personalId" | "departmentName" | "formType" | "selfRating" | "isManager" | "strengths" | "weaknesses"
  | "remedies" | "criteriaScoresJson" | "cstdcsReportJson" | "signatureUrl" | "submittedAt" | "academicYear">;

type HistoryRow = { year: string; content: string; decision: string };

export const RATING_LABELS: Record<string, string> = {
  HOAN_THANH_XUAT_SAC_NHIEM_VU: "Hoàn thành xuất sắc nhiệm vụ",
  HOAN_THANH_TOT_NHIEM_VU: "Hoàn thành tốt nhiệm vụ",
  HOAN_THANH_NHIEM_VU: "Hoàn thành nhiệm vụ",
  KHONG_HOAN_THANH_NHIEM_VU: "Không hoàn thành nhiệm vụ",
};

function parse<T>(json: string | undefined): Partial<T> {
  if (!json) return {};
  try {
    return (typeof json === "string" ? JSON.parse(json) : json) as Partial<T>;
  } catch {
    return {};
  }
}

function signDate(submittedAt?: string) {
  const d = submittedAt ? new Date(submittedAt) : new Date();
  return { signDay: String(d.getDate()).padStart(2, "0"), signMonth: String(d.getMonth() + 1).padStart(2, "0"), signYear: String(d.getFullYear()) };
}

const isWorkerForm = (formType?: string) => formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG";

/** Mẫu 01 (viên chức) or Mẫu 02 (người lao động), chosen from the form type. */
export async function exportMau0102(d: DossierForExport) {
  const worker = isWorkerForm(d.formType);
  const c = parse<Record<string, string>>(d.criteriaScoresJson);
  const manager = Boolean(d.isManager);
  const notManager = "Không áp dụng (Không giữ chức vụ quản lý)";
  const combined = [
    d.strengths ? `1. Ưu điểm nổi bật:\n${d.strengths}` : "",
    d.weaknesses ? `2. Tồn tại, hạn chế:\n${d.weaknesses}` : "",
    d.remedies ? `3. Phương hướng khắc phục:\n${d.remedies}` : "",
  ].filter(Boolean).join("\n\n");

  await exportDocxWithData(
    worker ? "/templates/02.MauNguoiLaodong_template.docx" : "/templates/01.MauVienChuc_template.docx",
    {
      academicYear: d.academicYear || "",
      fullName: d.fullName || "",
      position: worker ? "Nhân viên / Người lao động" : manager ? "Cán bộ quản lý / Trưởng đơn vị" : "Giảng viên",
      departmentName: d.departmentName || "",
      politicalIdeology: c.politicalIdeology || "Chấp hành tốt đường lối của Đảng, chính sách pháp luật của Nhà nước.",
      ethicsLifestyle: c.ethicsLifestyle || "Giữ gìn phẩm chất đạo đức nhà giáo, lối sống lành mạnh, trung thực.",
      workStyle: c.workStyle || "Có tinh thần trách nhiệm, tác phong làm việc khoa học, đúng giờ.",
      disciplineSense: c.disciplineSense || "Chấp hành tốt kỷ luật lao động và nội quy quy chế của Nhà trường.",
      taskPerformance: c.taskPerformance || "Hoàn thành đầy đủ khối lượng giảng dạy và chỉ tiêu nghiên cứu khoa học được giao.",
      serviceAttitude: c.serviceAttitude || "Tận tình, chu đáo, đúng chuẩn mực văn hóa ứng xử sư phạm.",
      unitOperationResult: manager ? (c.unitOperationResult || "Đơn vị hoàn thành kế hoạch năm.") : notManager,
      leadershipCapacity: manager ? (c.leadershipCapacity || "Lãnh đạo, điều hành đơn vị đạt chỉ tiêu.") : notManager,
      solidarityCapacity: manager ? (c.solidarityCapacity || "Đoàn kết nội bộ vững mạnh.") : notManager,
      strengths: d.strengths || "Hoàn thành tốt mọi nhiệm vụ được giao, có tinh thần trách nhiệm và tích cực tham gia các phong trào.",
      weaknesses: d.weaknesses || "Đôi lúc tiến độ một số báo cáo chuyên môn còn phải chờ đôn đốc.",
      remedies: d.remedies || "Chủ động sắp xếp thời gian khoa học hơn, tiếp tục nghiên cứu đổi mới phương pháp giảng dạy.",
      strengthsWeaknessesRemedies: combined || "Hoàn thành tốt mọi nhiệm vụ được giao.",
      selfRating: (d.selfRating && RATING_LABELS[d.selfRating]) || "Hoàn thành tốt nhiệm vụ",
      ...signDate(d.submittedAt),
      signatureImage: d.signatureUrl || "",
    },
    `${worker ? "02_Phieu_danh_gia_NLD" : "01_Phieu_danh_gia_VC"}_${d.personalId || "can_bo"}.docx`,
  );
}

/** Mẫu 06: báo cáo thành tích CSTĐCS, with the three history tables kept in cstdcsReportJson. */
export async function exportMau06(d: DossierForExport) {
  const r = parse<Record<string, string> & { ratingsHistory: HistoryRow[]; titlesHistory: HistoryRow[]; awardsHistory: HistoryRow[] }>(d.cstdcsReportJson);
  await exportDocxWithData(
    "/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx",
    {
      fullName: d.fullName || "",
      departmentName: d.departmentName || "",
      position: r.position || (d.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên"),
      birthDate: r.birthDate || "",
      gender: r.gender || "",
      ethnicity: r.ethnicity || "",
      homeTown: r.homeTown || "",
      residence: r.residence || "",
      educationLevel: r.educationLevel || "",
      degree: r.degree || "",
      duties: r.duties || "Thực hiện đầy đủ nhiệm vụ giảng dạy, NCKH và công tác chuyên môn được giao.",
      results: r.results || "Hoàn thành xuất sắc nhiệm vụ giảng dạy và nghiên cứu khoa học theo định mức của Nhà trường.",
      initiativeName: r.initiativeName || "Sáng kiến đổi mới phương pháp giảng dạy và ứng dụng công nghệ thông tin",
      decisionNumber: r.decisionNumber || "Số ... /QĐ-ĐHCN",
      initiativeSummary: r.initiativeSummary || "Sáng kiến đã được áp dụng hiệu quả vào công tác đào tạo và nghiên cứu khoa học của Khoa và Nhà trường.",
      ratingsHistory: r.ratingsHistory ?? [],
      titlesHistory: r.titlesHistory ?? [],
      awardsHistory: r.awardsHistory ?? [],
      ...signDate(d.submittedAt),
      signatureImage: d.signatureUrl || "",
    },
    `06_Bao_cao_CSTDCS_${d.personalId || "can_bo"}.docx`,
  );
}
