import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import { saveAs } from "file-saver";
import { evaluationApi } from "@/features/evaluation/api";
import { exportForm, fillForm, type FormTemplateCode } from "@/features/evaluation/formTemplates";
import type { SourceContext } from "@/services/formTemplate.types";

/** Tải file đã lưu trong bộ hồ sơ lúc nộp (tên gốc, bỏ tiền tố uuid_ của kho). */
export async function downloadStoredFile(key: string) {
  // "doc:<hồ sơ>/<mã>": tài liệu đã chốt, server tạo file khi mở lần đầu
  if (key.startsWith("doc:")) {
    const [dossierId, ...rest] = key.slice(4).split("/");
    const doc = await evaluationApi.getDossierDocument(dossierId, rest.join("/"));
    if (!doc) throw new Error("Không tìm thấy tài liệu đã chốt.");
    saveAs(doc.blob, doc.fileName ?? "ho_so.docx");
    return;
  }
  saveAs(await evaluationApi.getDossierScan(key), (key.split("/").pop() ?? "ho_so.docx").replace(/^[0-9a-f-]{36}_/, ""));
}
import type { PersonalEvaluationResponseDto } from "@/services/evaluation.types";

/** The fields of a personal evaluation the Word forms need; the dossier page passes its unsaved state in this shape. */
export type DossierForExport = Pick<PersonalEvaluationResponseDto,
  "fullName" | "personalId" | "departmentName" | "formType" | "selfRating" | "isManager" | "strengths" | "weaknesses"
  | "remedies" | "criteriaScoresJson" | "cstdcsReportJson" | "signatureUrl" | "submittedAt" | "academicYear">
  & Partial<Pick<PersonalEvaluationResponseDto, "leaderSignatureUrl" | "leaderSignerName" | "extraValues">> & { id?: string };

/** Phiếu của người này: hệ thống lấy "Dữ liệu hệ thống" của mẫu theo đúng phiếu (người, đợt, đơn vị). */
const ctxOf = (d: DossierForExport) => (d.id ? { evaluationId: d.id } : undefined);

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

export const isWorkerForm = (formType?: string | null) => formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG";

/** Mục III (đơn vị / lãnh đạo ghi): ý kiến tập thể, nhận xét của lãnh đạo, ngày + chữ ký + tên người nhận xét. */
/** Mẫu 01 III.2 của chính trưởng đơn vị: để trống hẳn (không dòng chấm). */
export const LEADER_PART_BLANK = { leaderComment: "", leaderSignature: "", leaderName: "", leaderSignDay: "", leaderSignMonth: "", leaderSignYear: "" };

export type Mau0102Part3 = Partial<Record<"collectiveOpinion" | "leaderComment" | "leaderSignature" | "leaderName"
  | "leaderSignDay" | "leaderSignMonth" | "leaderSignYear", string>>;

const mau0102File = (d: DossierForExport) =>
  `${isWorkerForm(d.formType) ? "02_Phieu_danh_gia_NLD" : "01_Phieu_danh_gia_VC"}_${d.personalId || "can_bo"}.docx`;

/** Mục IV (Nhà trường): nhận xét, xếp loại, ngày + chữ ký + tên người ký — chỉ có sau khi ban hành quyết định. */
export type Mau0102Part4 = Partial<Record<"schoolComment" | "schoolRatingText" | "schoolSignature" | "schoolSignerName"
  | "schoolSignDay" | "schoolSignMonth" | "schoolSignYear", string>>;

const DOTS = "..............................................................................................................";
// không còn cấp Trường (NO_SCHOOL): mục IV để trắng hẳn; có cấp Trường thì giữ dòng chấm để ghi tay như mẫu gốc
const PART4_BLANK: Mau0102Part4 = NO_SCHOOL
  ? { schoolComment: "", schoolRatingText: "", schoolSignature: "", schoolSignerName: "", schoolSignDay: "", schoolSignMonth: "", schoolSignYear: "" }
  : {
    schoolComment: DOTS, schoolRatingText: DOTS, schoolSignature: "", schoolSignerName: "",
    schoolSignDay: "....", schoolSignMonth: "....", schoolSignYear: "20…",
  };

/** Ngày ký của quyết định → {prefix}SignDay/Month/Year. */
export function decisionDay(signDate: string | undefined | null) {
  const d = signDate ? new Date(signDate) : null;
  if (!d || isNaN(d.getTime())) return { day: "", month: "", year: "" };
  return { day: String(d.getDate()).padStart(2, "0"), month: String(d.getMonth() + 1).padStart(2, "0"), year: String(d.getFullYear()) };
}

/** Mục IV từ đánh giá của Nhà trường + quyết định đã ký; chưa ký → để dòng chấm. */
export function part4From(e: { schoolComment?: string | null; schoolRating?: string | null; unitRating?: string | null; selfRating?: string | null },
                          decision?: { signature?: string; signerName?: string; signDate?: string } | null): Mau0102Part4 {
  if (!decision?.signature) return {};
  const t = decisionDay(decision.signDate);
  const rating = e.schoolRating || e.unitRating || e.selfRating;
  return {
    ...(e.schoolComment?.trim() ? { schoolComment: e.schoolComment } : {}),
    ...(rating ? { schoolRatingText: RATING_LABELS[rating] ?? "" } : {}),
    schoolSignature: decision.signature, schoolSignerName: decision.signerName ?? "",
    schoolSignDay: t.day, schoolSignMonth: t.month, schoolSignYear: t.year,
  };
}

/** Dữ liệu để chốt một tài liệu của bộ hồ sơ (server điền khi có người mở): cùng giá trị như lúc xuất file. */
export interface DocPayload { kind: "FORM" | "SUPPLEMENT"; code?: string; templateId?: string; values: Record<string, unknown>; context?: SourceContext }

/** Mẫu 01/02 — dữ liệu (không điền file), cùng giá trị với mau0102Blob. */
export function mau0102Payload(d: DossierForExport, part3: Mau0102Part3 = {}, part4: Mau0102Part4 = {}): DocPayload {
  return { kind: "FORM", code: isWorkerForm(d.formType) ? "MAU_02" : "MAU_01", values: { ...mau0102Values(d), ...PART3_BLANK, ...part3, ...PART4_BLANK, ...part4 }, context: ctxOf(d) };
}

/** Mẫu 01/02 đã điền (cả mục III, IV nếu có) — dùng cho gói ZIP. */
export async function mau0102Blob(d: DossierForExport, part3: Mau0102Part3 = {}, part4: Mau0102Part4 = {}) {
  const p = mau0102Payload(d, part3, part4);
  return { name: mau0102File(d), blob: await fillForm(p.code as FormTemplateCode, p.values, undefined, p.context) };
}

/** Chưa có dữ liệu mục III: giữ dòng chấm như mẫu gốc để ghi tay. */
const PART3_BLANK: Mau0102Part3 = {
  collectiveOpinion: "..............................................................................................................", leaderComment: "..............................................................................................................",
  leaderSignature: "", leaderName: "", leaderSignDay: "....", leaderSignMonth: "....", leaderSignYear: "20…",
};

/** Mẫu 01 (viên chức) or Mẫu 02 (người lao động), chosen from the form type. */
export async function exportMau0102(d: DossierForExport, part3: Mau0102Part3 = {}, part4: Mau0102Part4 = {}) {
  await exportForm(isWorkerForm(d.formType) ? "MAU_02" : "MAU_01", { ...mau0102Values(d), ...PART3_BLANK, ...part3, ...PART4_BLANK, ...part4 }, mau0102File(d), undefined, ctxOf(d));
}

/** Nội dung Mẫu 01/02 cá nhân kê khai (dùng cả cho màn xem của Nhà trường). */
export function mau0102Values(d: DossierForExport) {
  const c = parse<Record<string, string>>(d.criteriaScoresJson);
  const manager = Boolean(d.isManager);
  const notManager = "Không áp dụng (Không giữ chức vụ quản lý)";
  const combined = [
    d.strengths ? `1. Ưu điểm nổi bật:\n${d.strengths}` : "",
    d.weaknesses ? `2. Tồn tại, hạn chế:\n${d.weaknesses}` : "",
    d.remedies ? `3. Phương hướng khắc phục:\n${d.remedies}` : "",
  ].filter(Boolean).join("\n\n");

  return {
      ...(d.extraValues ?? {}), // "Thông tin bổ sung" — ô nhập tự sinh từ biến của mẫu
      academicYear: d.academicYear || "",
      fullName: d.fullName || "",
      position: c.position || "",
      departmentName: d.departmentName || "",
      politicalIdeology: c.politicalIdeology || "",
      ethicsLifestyle: c.ethicsLifestyle || "",
      workStyle: c.workStyle || "",
      disciplineSense: c.disciplineSense || "",
      taskPerformance: c.taskPerformance || "",
      serviceAttitude: c.serviceAttitude || "",
      unitOperationResult: manager ? (c.unitOperationResult || "") : notManager,
      leadershipCapacity: manager ? (c.leadershipCapacity || "") : notManager,
      solidarityCapacity: manager ? (c.solidarityCapacity || "") : notManager,
      strengths: d.strengths || "",
      weaknesses: d.weaknesses || "",
      remedies: d.remedies || "",
      strengthsWeaknessesRemedies: combined || "",
      selfRating: (d.selfRating && RATING_LABELS[d.selfRating]) || "",
      ...signDate(d.submittedAt),
      signatureImage: d.signatureUrl || "",
  };
}

type Initiative = { name?: string; year?: string; coauthor?: boolean; summary?: string; scope?: string; decision?: string };
type Mau06Json = Record<string, string> & {
  initiatives?: Initiative[]; ratingsHistory?: HistoryRow[]; titlesHistory?: HistoryRow[]; awardsHistory?: HistoryRow[];
  extraValues?: Record<string, unknown>;
};

/** Dòng trống của mẫu gốc (II.3) khi chưa có quyết định đã xác thực — để ghi tay, không phải dữ liệu. */
const BLANK_DECISION = "Số ……../QĐ-ĐHCN, ngày …../…./….. của Trường ĐHCN TPHCM";

/**
 * Dữ liệu điền Mẫu 6 (theo mẫu số 6 của bộ biểu mẫu TĐKT) — dùng chung cho trang Kê khai, Chi bộ và gói hồ sơ đơn vị.
 * Sáng kiến chỉ in khi có (nhánh "Hoàn thành xuất sắc nhiệm vụ" không cần sáng kiến, CV 882 tr.5–6);
 * II.3 chỉ năm học liền trước; bảng III chỉ dòng đã được TC-HC xác thực (lọc khi điền form).
 */
export function buildMau06Data(d: DossierForExport) {
  const r = parse<Mau06Json>(d.cstdcsReportJson);
  const legacy: Initiative[] = r.initiativeName ? [{ name: r.initiativeName, year: d.academicYear, summary: r.initiativeSummary, decision: r.decisionNumber }] : [];
  const initiatives = (r.initiatives?.length ? r.initiatives : legacy)
    .filter((i) => i.name?.trim())
    .map((i) => ({ name: i.name!.trim(), year: i.year || d.academicYear || "", coauthor: Boolean(i.coauthor),
      summary: i.summary || "", scope: i.scope || "", decision: i.decision || "" }));
  const start = Number((d.academicYear ?? "").slice(0, 4));
  const prev = r.ratingsHistory?.[0];
  return {
    ...(r.extraValues ?? {}), // biến mới của mẫu Mẫu 6 (form sinh theo mẫu)
    fullName: d.fullName || "",
    departmentName: d.departmentName || "",
    position: r.position || "",
    birthDate: /^\d{4}-\d{2}-\d{2}$/.test(r.birthDate || "") ? r.birthDate!.split("-").reverse().join("/") : r.birthDate || "",
    gender: r.gender || "",
    ethnicity: [r.ethnicity, r.religion].filter((x) => x?.trim()).join(", "),
    homeTown: r.homeTown || "",
    residence: r.residence || "",
    educationLevel: r.educationLevel || "",
    degree: r.degree || "",
    duties: r.duties || "",
    results: r.results || "",
    initiatives,
    prevYear: prev?.year || (start > 0 ? `${start - 1}-${start}` : ""),
    prevRating: prev?.content || "",
    prevDecision: prev?.decision || BLANK_DECISION,
    titlesHistory: r.titlesHistory ?? [],
    awardsHistory: r.awardsHistory ?? [],
    ...signDate(d.submittedAt),
    signatureImage: d.signatureUrl || "",
    leaderSignatureImage: d.leaderSignatureUrl || "",
    leaderSignerName: d.leaderSignerName || "",
  };
}

/** Mẫu 6: Báo cáo thành tích đề nghị danh hiệu CSTĐCS. */
export async function exportMau06(d: DossierForExport) {
  await exportForm(
    "MAU_06_CSTDCS",
    buildMau06Data(d),
    `06_Bao_cao_CSTDCS_${d.personalId || "can_bo"}.docx`,
    undefined,
    ctxOf(d),
  );
}

/** Mẫu 03 — dữ liệu (không điền file); null nếu chi bộ chưa nhận xét. */
export function mau03PartyPayload(ev: PersonalEvaluationResponseDto, partyCellName?: string): DocPayload | null {
  const r = ev.partyCellReview;
  if (!r) return null;
  const t = new Date(r.reviewedAt || Date.now());
  const proper = (partyCellName || (ev.departmentName ? `Chi bộ ${ev.departmentName}` : "")).replace(/^chi bộ\s*/i, "").trim();
  const split = !!(r.politicalIdeology || r.ethicsLifestyle || r.disciplineAwareness || r.workStyle);
  let position = "";
  try { position = (JSON.parse(ev.criteriaScoresJson || "{}") as { position?: string }).position || ""; } catch { /* để trống */ }
  const data = {
    ...(r.extraValues ?? {}), // biến mới của mẫu Mẫu 03 (form sinh theo mẫu)
    partyCellDisplay: proper.toUpperCase(), partyCellProperName: proper,
    partyCellName: `Chi bộ ${proper}`, partyCellUpper: `CHI BỘ ${proper.toUpperCase()}`,
    fullName: (ev.fullName || "").toUpperCase(), position, departmentName: ev.departmentName || "",
    politicalIdeology: split ? r.politicalIdeology || "" : r.politicalMoralAssessment || "",
    ethicsLifestyle: r.ethicsLifestyle || "", disciplineAwareness: r.disciplineAwareness || "", workStyle: r.workStyle || "",
    dutyAssessment: r.dutyAssessment || "", leadershipAssessment: r.leadershipAssessment || "", weaknesses: r.weaknesses || "",
    signDay: String(t.getDate()).padStart(2, "0"), signMonth: String(t.getMonth() + 1).padStart(2, "0"), signYear: String(t.getFullYear()),
    secretarySignature: r.signatureUrl || "", secretaryName: r.reviewerName || "",
  };
  return { kind: "FORM", code: "MAU_03", values: data, context: { evaluationId: ev.id } };
}

/** Mẫu 03: nhận xét của chi bộ đối với đảng viên (từ nhận xét đã lưu); null nếu chưa có nhận xét. */
export async function mau03PartyBlob(ev: PersonalEvaluationResponseDto, partyCellName?: string) {
  const p = mau03PartyPayload(ev, partyCellName);
  if (!p) return null;
  return { name: `03_Nhan_xet_chi_bo_${ev.personalId || "dang_vien"}.docx`, blob: await fillForm("MAU_03", p.values, undefined, p.context) };
}
