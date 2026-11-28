/** PREPARING: đã phát hành — thư ký nạp điểm tháng, viên chức chưa thấy; tự mở vào ngày bắt đầu (PHASE-11). */
export type PeriodStatus = "DRAFT" | "PREPARING" | "OPEN" | "CLOSED" | "ARCHIVED";

export type MonthlyRatingGrade = "A" | "B" | "C" | "D" | "KHONG_XEP_LOAI" | "NGHI_THAI_SAN" | "NGHI_OM";

export type PersonalEvaluationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PARTY_REVIEWED"
  /** Trưởng đơn vị đã duyệt — hồ sơ vào danh sách bình xét thi đua cá nhân. */
  | "UNIT_APPROVED"
  | "UNIT_REVIEWED"
  | "FINAL_APPROVED"
  | "RETURNED";

export type EvaluationFormType =
  | "MAU_01_VIEN_CHUC"
  | "MAU_02_NGUOI_LAO_DONG"
  | "MAU_02_VIEN_CHUC"
  | "MAU_06_NGUOI_LAO_DONG";

export type AnnualEvaluationRating =
  | "HOAN_THANH_XUAT_SAC_NHIEM_VU"
  | "HOAN_THANH_TOT_NHIEM_VU"
  | "HOAN_THANH_NHIEM_VU"
  | "KHONG_HOAN_THANH_NHIEM_VU";

export interface PeriodResponseDto {
  /** Công văn hướng dẫn tổng kết thi đua của Trường (in vào Tờ trình Mẫu 1). */
  guidanceDocNumber?: string;
  guidanceDocDate?: string;
  id: string;
  academicYear: string;
  name: string;
  ratingDeadline: string;
  startDate: string;
  personalDeadline: string;
  /** Hạn chi bộ nhận xét & trưởng đơn vị duyệt = chốt danh sách bình xét. */
  reviewDeadline: string;
  unitDeadline: string;
  /** Tên / mô tả từng giai đoạn (thẻ giai đoạn khi tạo đợt); null = tên mặc định. */
  phases?: PeriodPhase[] | null;
  /** Không còn dùng (đợt kết thúc khi ban hành quyết định); đợt cũ / công cụ kiểm thử có thể có. */
  endDate?: string;
  status: PeriodStatus;
  activeStage?: string;
  createdAt: string;
}

export interface EndStageEarlyRequestDto {
  stage?: string;
  action?: "END_STAGE" | "REOPEN_STAGE" | "FAST_FORWARD";
  targetStage?: string;
  note?: string;
}

/** Thẻ giai đoạn của đợt: key STAGE_1_INDIVIDUAL | STAGE_2_PARTY_REVIEW | STAGE_3_UNIT_MEETING. */
export interface PeriodPhase {
  key: string;
  name: string;
  description: string;
}

export interface UpdatePeriodRequestDto {
  phases?: PeriodPhase[];
  /** Chỉ sửa được khi đợt còn Nháp. */
  academicYear?: string;
  /** Công văn hướng dẫn tổng kết thi đua của Trường (in vào Tờ trình Mẫu 1). */
  guidanceDocNumber?: string;
  guidanceDocDate?: string;
  name?: string;
  ratingDeadline?: string;
  startDate?: string;
  personalDeadline?: string;
  reviewDeadline?: string;
  unitDeadline?: string;
  /** GĐ4 Công bố: hạn Hội đồng trường bỏ phiếu duyệt khoa. */
  endDate?: string;
  status?: PeriodStatus;
  activeStage?: string;
}

export interface CreatePeriodRequest {
  /** Công văn hướng dẫn tổng kết thi đua của Trường (in vào Tờ trình Mẫu 1). */
  guidanceDocNumber?: string;
  guidanceDocDate?: string;
  academicYear: string;
  name: string;
  /** deploy_v6: không gửi — backend tự đặt trước ngày bắt đầu. */
  ratingDeadline?: string;
  phases?: PeriodPhase[];
  /** Biểu mẫu của đợt: mã chức năng → id mẫu V3. */
  templates?: Record<string, string>;
  startDate: string;
  personalDeadline: string;
  /** Hạn chi bộ nhận xét & trưởng đơn vị duyệt = chốt danh sách bình xét. */
  reviewDeadline: string;
  unitDeadline: string;
  /** GĐ4 Công bố: hạn Hội đồng trường bỏ phiếu duyệt khoa (hết hạn thì đợt kết thúc). */
  endDate: string;
}

export interface RowErrorDto {
  rowNumber: number;
  personalId: string;
  /** Họ tên trong hệ thống (rỗng nếu mã không tồn tại). */
  fullName?: string | null;
  reason: string;
}

export interface MonthlyRatingMissingDto {
  userId: string;
  personalId: string;
  fullName: string;
  /** Tháng để trống theo thứ tự năm học (8…12, 1…7). */
  months: number[];
  confirmed: boolean;
  confirmedBy?: string | null;
  confirmedAt?: string | null;
}
export type MonthlyRatingBatchStatus = "DRAFT" | "SUBMITTED" | "PUBLISHED" | "REJECTED" | "WITHDRAWN";

export interface MonthlyRatingImportResultDto {
  totalRows: number;
  successCount: number;
  errorCount: number;
  errors: RowErrorDto[];
  /** Lô được tạo (null nếu cả tệp bị từ chối). */
  batchId?: string | null;
  /** SUBMITTED: Thư ký nạp, chờ TC-HC duyệt · PUBLISHED: TC-HC nạp, có hiệu lực ngay. */
  batchStatus?: MonthlyRatingBatchStatus | null;
  message?: string | null;
  /** Họ tên người có ô xếp loại để trống. */
  blankStaff?: string[];
  /** true: tệp có ô trống, chưa nạp — xác nhận rồi gửi lại với allowBlank. */
  needsBlankConfirm?: boolean;
}

/** Một lô điểm tháng (Thư ký Khoa nạp → TC-HC ban hành / trả lại). */
export interface MonthlyRatingBatchDto {
  id: string;
  periodId: string;
  departmentId?: string | null;
  departmentName: string;
  status: MonthlyRatingBatchStatus;
  sourceFileName?: string | null;
  itemCount: number;
  staffCount: number;
  submittedBy?: string;
  /** Họ tên người nạp (chủ lô nháp). */
  submittedByName?: string;
  submittedAt: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectReason?: string | null;
  items?: MonthlyRatingResponseDto[] | null;
  /** Người có tháng để trống (tháng không được đánh giá) — chỉ khi xem chi tiết. */
  missing?: MonthlyRatingMissingDto[] | null;
  /** Cán bộ của đơn vị không có trong tệp (chỉ cảnh báo). */
  notInFile?: string[] | null;
  /** Số người có tháng trống chưa xác nhận — gửi được khi = 0. */
  unconfirmedCount?: number;
}

export interface MonthlyRatingResponseDto {
  id: string;
  userId: string;
  personalId: string;
  fullName: string;
  /** Đơn vị hiện tại của cán bộ (thẻ tiến độ của TC-HC). */
  departmentId?: string | null;
  periodId: string;
  month: number;
  year: number;
  rating: MonthlyRatingGrade;
  note?: string;
  /** Chỉ trong chi tiết lô: kỷ luật gắn với tháng này. */
  disciplineLevel?: "REPRIMAND" | "WARNING" | "DEMOTION" | "DISMISSAL" | null;
  disciplineDecision?: string | null;
}

/** ELIGIBLE: đạt · INELIGIBLE: không đạt · PENDING_DATA: còn thiếu dữ liệu (ví dụ tháng chưa ban hành điểm). */
export type EligibilityStatus = "ELIGIBLE" | "INELIGIBLE" | "PENDING_DATA";

export interface EligibilityResultDto {
  awardTitle: string;
  status?: EligibilityStatus;
  eligible: boolean;
  /** Tiêu chuẩn bị vi phạm, kèm trích dẫn trang CV 882. */
  failedReasons: string[];
  /** Dữ liệu còn thiếu khiến chưa thể kết luận. */
  pendingReasons?: string[];
  metrics: Record<string, unknown>;
  /** Căn cứ CSTĐCS: Xuất sắc hoặc Sáng kiến. */
  basis?: "EXCELLENT" | "INNOVATION" | null;
}

/** Một ô của lưới 12 tháng (T8 → T7). grade = null: chưa có kết quả; employed = false: trước ngày tuyển dụng. */
export interface MonthlyRatingItemDto {
  month: number;
  year: number;
  grade?: MonthlyRatingGrade | null;
  employed?: boolean;
  /** Tháng 7 chưa có điểm, tạm tính A (không có kỷ luật trong tháng); điểm thật ban hành sau sẽ thay. */
  provisional?: boolean;
}

export interface PersonalEvaluationSnapshotDto {
  userId: string;
  annualRating: string;
  monthlyRatings: MonthlyRatingGrade[];
  maxDisciplineSeverity?: string;
  isFacultyMember: boolean;
  teachingQuotaMet: boolean;
  nckhQuotaMet: boolean;
  hasApprovedInnovation: boolean;
  workingMonths: number;
  missingMonths?: number;
  newHire?: boolean;
}

export interface PersonalEligibilitySummaryDto {
  userId: string;
  personalId: string;
  fullName: string;
  periodId: string;
  snapshot: PersonalEvaluationSnapshotDto;
  ldttResult: EligibilityResultDto;
  cstdcsResult: EligibilityResultDto;
  highestEligibleTitle?: string;
  monthlyRatings?: MonthlyRatingItemDto[];
  emulationGateResult?: EligibilityResultDto;
}

// ─── Phase 2: Personal Evaluation (Module 1) DTOs ──────────────────────────────

export interface PersonalEvaluationRequestDto {
  periodId: string;
  /** Bỏ trống khi người kê khai chưa chọn mẫu (bắt buộc khi nộp). */
  formType?: EvaluationFormType;
  selfRating: AnnualEvaluationRating;
  registeredTitles?: string[];
  strengths?: string;
  weaknesses?: string;
  remedies?: string;
  criteriaScoresJson?: string;
  signatureUrl?: string;
  cstdcsReportJson?: string;
  /** "Thông tin bổ sung" (ô nhập tự sinh từ mẫu V3): tên biến → giá trị. */
  extraValues?: Record<string, unknown>;
  isProxy?: boolean;
  proxyTargetUserId?: string;
  proxySignatureScanUrl?: string;
}

export interface PartyCellReviewResponseDto {
  id: string;
  evaluationId: string;
  partyCellId: string;
  reviewerId: string;
  reviewerName?: string;
  /** Bản ghép 4 mục con của mục 1.1 (backend tạo). */
  politicalMoralAssessment: string;
  /** Mẫu 03 mục 1.1 — 4 mục con theo mẫu gốc. */
  politicalIdeology?: string;
  ethicsLifestyle?: string;
  disciplineAwareness?: string;
  workStyle?: string;
  dutyAssessment?: string;
  leadershipAssessment: string;
  weaknesses?: string;
  signatureUrl?: string;
  reviewedAt: string;
  /** Biến mới của mẫu Mẫu 03 (form sinh theo mẫu). */
  extraValues?: Record<string, unknown> | null;
}

export interface PartyCellReviewRequestDto {
  evaluationId: string;
  /** Mẫu 03 mục 1.1 — 4 mục con theo mẫu gốc. */
  politicalIdeology: string;
  ethicsLifestyle: string;
  disciplineAwareness: string;
  workStyle: string;
  dutyAssessment?: string;
  leadershipAssessment: string;
  weaknesses?: string;
  signatureUrl?: string;
  /** Biến mới của mẫu Mẫu 03 (form sinh theo mẫu). */
  extraValues?: Record<string, unknown> | null;
}

export interface PersonalEvaluationResponseDto {
  id: string;
  periodId: string;
  academicYear?: string;
  periodName?: string;
  userId: string;
  personalId: string;
  fullName: string;
  departmentName?: string;
  /** null: người kê khai chưa chọn Mẫu 01 / Mẫu 02. */
  formType?: EvaluationFormType | null;
  status: PersonalEvaluationStatus;
  selfRating: AnnualEvaluationRating;
  registeredTitles: string[];
  strengths?: string;
  weaknesses?: string;
  remedies?: string;
  criteriaScoresJson?: string;
  signatureUrl?: string;
  /** Mẫu 6: chữ ký và họ tên Trưởng đơn vị (người được đơn vị bầu CSTĐCS, sau khi hoàn thành họp). */
  leaderSignatureUrl?: string | null;
  leaderSignerName?: string | null;
  signedAt?: string;
  cstdcsReportJson?: string;
  /** "Thông tin bổ sung" (ô nhập tự sinh từ mẫu V3). */
  extraValues?: Record<string, unknown> | null;
  isProxy?: boolean;
  proxyUserId?: string;
  proxyUserName?: string;
  proxySignatureScanUrl?: string;
  isManager?: boolean;
  isPartyMember?: boolean;
  partyCellId?: string;
  returnReason?: string;
  /** Rating confirmed by the unit meeting (round 1 vote or re-rating). */
  unitRating?: AnnualEvaluationRating;
  unitRatingNote?: string;
  leaderComment?: string;
  schoolRating?: string | null;
  schoolComment?: string | null;
  schoolRatingNote?: string | null;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
  partyCellReview?: PartyCellReviewResponseDto;

  // Điều kiện bình xét thi đua & Kỷ luật
  workingMonths?: number;
  /** yyyy-MM-dd */
  hireDate?: string;
  /** Số tháng đã có kết quả bình xét (chỉ hiển thị, không còn chặn kê khai). */
  ratedMonths?: number;
  isUnderSixMonths?: boolean;
  hasActiveDiscipline?: boolean;
  activeDisciplineReason?: string;
  isEligibleForEmulation?: boolean;
  emulationIneligibleReason?: string;
  countMonthsA?: number;
  countMonthsB?: number;
  countMonthsC?: number;
  countMonthsD?: number;
  /** Lưới 12 tháng của năm học (T8 → T7). */
  monthlyRatings?: MonthlyRatingItemDto[];
  /** Kết quả thẩm định CV 882 theo mức tự xếp loại đã lưu. */
  ldttResult?: EligibilityResultDto;
  cstdcsResult?: EligibilityResultDto;
  /** Sáng kiến được công nhận cấp Trường trong năm học (tác giả chính hoặc đồng tác giả) — điền sẵn Mẫu 6. */
  approvedInnovations?: ApprovedInnovationDto[];

  // Khóa thao tác theo mốc hạn — backend tính, frontend chỉ đọc cờ
  /** Cán bộ còn được sửa / nộp (nháp: đến hạn cá nhân; bị trả về: đến hạn duyệt). */
  editable?: boolean;
  editLockReason?: string;
  reviewDeadline?: string;
  // Duyệt hồ sơ (trưởng đơn vị)
  approvedAt?: string;
  approvable?: boolean;
  approveBlockReason?: string;
  returnable?: boolean;
  /** Lịch sử xử lý hồ sơ (chỉ có ở API xem chi tiết / hồ sơ của tôi). */
  history?: EvaluationActionLogDto[];
}

export type EvaluationAction = "SUBMITTED" | "RESUBMITTED" | "PARTY_REVIEWED" | "APPROVED" | "RETURNED";

export interface EvaluationActionLogDto {
  action: EvaluationAction;
  actorPersonalId: string;
  actorName?: string;
  note?: string;
  createdAt: string;
}

export interface ApproveBatchResultDto {
  approvedCount: number;
  approvedIds: string[];
  skipped: { evaluationId: string; fullName?: string; reason: string }[];
}


// ─── Phase 3: Unit Evaluation & Emulation Dossier DTOs ────────────────────────

export type UnitEvaluationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPRAISED"
  | "APPROVED"
  | "RETURNED";

export type EmulationDossierStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING_COUNCIL_EXCEPTION"
  | "COUNCIL_APPROVED"
  | "RETURNED";

export type NominationType = "INDIVIDUAL" | "COLLECTIVE";

export interface UnitEvaluationRequestDto {
  periodId: string;
  departmentId: string;
  workReportSummary?: string;
  criteriaScoresJson?: string;
  totalSelfScore?: number;
  // chưa chọn được khi lưu nháp; nộp thì server bắt buộc (PHASE-10 WP4)
  proposedRating?: AnnualEvaluationRating;
  meetingMinutesSummary?: string;
  meetingDate?: string;
  attendeeCount?: number;
  totalStaffCount?: number;
  voteRatio?: number;
}

export interface UnitEvaluationResponseDto {
  id: string;
  periodId: string;
  academicYear?: string;
  periodName?: string;
  departmentId: string;
  departmentName: string;
  status: UnitEvaluationStatus;
  workReportSummary?: string;
  criteriaScoresJson?: string;
  totalSelfScore: number;
  proposedRating: AnnualEvaluationRating;
  maxDisciplineSeverity?: string;
  isRatingCapped: boolean;
  ratingCap?: AnnualEvaluationRating;
  capReason?: string;
  meetingMinutesSummary?: string;
  meetingDate?: string;
  attendeeCount?: number;
  totalStaffCount?: number;
  voteRatio?: number;
  appraisalScore?: number;
  appraisalRating?: AnnualEvaluationRating;
  appraisalComment?: string;
  /** PHASE-15: Mẫu 07 Nhà trường chấm (cột BGH + ghi chú). */
  schoolCriteriaJson?: string | null;
  version: number;
  submittedAt?: string;
  submittedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UnitPrecheckSummaryDto {
  departmentId: string;
  departmentName: string;
  periodId: string;
  totalStaff: number;
  submittedStaffCount: number;
  /** Hồ sơ đã được trưởng đơn vị duyệt — danh sách bình xét. */
  approvedStaffCount?: number;
  /** Đã nộp nhưng chưa duyệt — bị loại khi chốt danh sách. */
  pendingApprovalCount?: number;
  returnedCount?: number;
  reviewDeadline?: string;
  /** Đã qua hạn duyệt: danh sách chốt, được họp bỏ phiếu. */
  listFrozen?: boolean;
  eligibleLdttCount: number;
  cstdcsQuota: number;
  maxDisciplineSeverity?: string;
  isRatingCapped: boolean;
  ratingCap?: AnnualEvaluationRating;
  capReason?: string;
  unitEligibleLdtt: boolean;
  unitEligibleLdxs: boolean;
  collectiveFailedReasons: string[];
  /** Mức độ hoàn thành của đơn vị dùng để xét (thẩm định nếu có, nếu chưa thì đề xuất). */
  unitRating?: AnnualEvaluationRating | null;
  eligibleCstdcsCount?: number;
  unitLdttResult?: EligibilityResultDto;
  unitLdxsResult?: EligibilityResultDto;
  /** Mẫu 07 — Tiêu chí II.1 do hệ thống tính (PHASE-13). */
  criteriaII1Level?: string | null;
  criteriaII1Score?: number | null;
  criteriaII1Reason?: string | null;
}

export interface EmulationNominationDto {
  id?: string;
  userId?: string;
  userFullName?: string;
  personalId?: string;
  nominationType: NominationType;
  awardTitle: string;
  unitRating?: string;
  isRecommended: boolean;
  voteCount?: number;
  voteTotal?: number;
  votePercentage?: number;
  note?: string;
}

export interface EmulationDossierRequestDto {
  periodId: string;
  /** Chữ ký Trưởng đơn vị chọn khi nộp (Profile hoặc ký mới); trống = chữ ký Profile. */
  leaderSignature?: string;
  departmentId: string;
  proposalNumber?: string;
  proposalDate?: string;
  unitTitleProposed?: string;
  meetingMinutesNumber?: string;
  meetingDate?: string;
  attendeeCount?: number;
  absentCount?: number;
  nominations?: EmulationNominationDto[];
  hasExceptionExplanation?: boolean;
  exceptionExplanationText?: string;
  exceptionAttachmentUrl?: string;
  scannedCollectiveReportUrl?: string;
  scannedProposalUrl?: string;
  scannedIndividualMinutesUrl?: string;
  scannedQualityMinutesUrl?: string;
  scannedMinutesUrl?: string;
  scannedSummaryListUrl?: string;
  collectiveReportJson?: string;
  /** "Thông tin bổ sung" của các mẫu đơn vị: {mã mẫu: {biến: giá trị}}. */
  extraValues?: Record<string, Record<string, unknown>>;
}

export interface EmulationDossierResponseDto {
  /** Bộ hồ sơ đã lưu lúc nộp: mã tài liệu (MAU_07, MAU_0102:<evaluationId>, MAU_03:…, MAU_06:…) -> object key. */
  archivedFiles?: Record<string, string>;
  /** Tài liệu đã chốt dữ liệu lúc Ký nộp (file tạo khi mở lần đầu qua getDossierDocument). */
  snapshotKeys?: string[];
  /** "Thông tin bổ sung" của các mẫu đơn vị: {mã mẫu: {biến: giá trị}}. */
  extraValues?: Record<string, Record<string, unknown>>;
  id: string;
  periodId: string;
  academicYear?: string;
  periodName?: string;
  departmentId: string;
  departmentName: string;
  status: EmulationDossierStatus;
  proposalNumber?: string;
  proposalDate?: string;
  unitTitleProposed?: string;
  meetingMinutesNumber?: string;
  meetingDate?: string;
  attendeeCount?: number;
  absentCount?: number;
  totalEligibleLdtt: number;
  cstdcsQuota: number;
  cstdcsNominatedCount: number;
  isCeilingExceeded: boolean;
  hasExceptionExplanation: boolean;
  exceptionExplanationText?: string;
  exceptionAttachmentUrl?: string;
  scannedCollectiveReportUrl?: string;
  scannedProposalUrl?: string;
  scannedIndividualMinutesUrl?: string;
  scannedQualityMinutesUrl?: string;
  scannedMinutesUrl?: string;
  scannedSummaryListUrl?: string;
  collectiveReportJson?: string;
  councilNote?: string;
  // PHASE-14: chữ ký từ Profile
  leaderName?: string;
  leaderSignature?: string;
  nominations: EmulationNominationDto[];
  version: number;
  submittedAt?: string;
  submittedBy?: string;
  createdAt: string;
  updatedAt: string;
}


// ─── Phase 4: Council Appraisal & Decision Issuance DTOs ─────────────────────

export type CouncilReviewStatus =
  | "PENDING"
  | "APPROVED"
  | "RETURNED"
  | "REJECTED"
  | "EXCEPTION_ACCEPTED";

export type EmulationDecisionStatus = "ISSUED" | "ARCHIVED" | "AMENDED";

export interface CouncilReviewRequestDto {
  dossierId: string;
  reviewStatus: CouncilReviewStatus;
  comments?: string;
  isExceptionAccepted?: boolean;
  exceptionReason?: string;
}

export interface CouncilReviewResponseDto {
  id: string;
  dossierId: string;
  periodId: string;
  departmentId: string;
  reviewerId?: string;
  reviewerName?: string;
  reviewStatus: CouncilReviewStatus;
  comments?: string;
  isExceptionAccepted?: boolean;
  exceptionReason?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface PaperBallotResultDto {
  id?: string;
  periodId: string;
  nominationId?: string;
  userId?: string;
  departmentId?: string;
  departmentName?: string;
  nomineeName: string;
  awardTitle: string;
  totalVotes: number;
  agreeVotes: number;
  disagreeVotes: number;
  voteRatio?: number;
  isPassed?: boolean;
  ballotScanUrl?: string;
  meetingDate?: string;
  note?: string;
  createdAt?: string;
}

export interface DepartmentAppraisalItemDto {
  departmentId: string;
  departmentName: string;
  dossierId: string;
  status: EmulationDossierStatus;
  proposalNumber?: string;
  proposalDate?: string;
  meetingMinutesNumber?: string;
  meetingDate?: string;
  totalEligibleLdtt: number;
  cstdcsQuota: number;
  cstdcsNominatedCount: number;
  isCeilingExceeded: boolean;
  hasExceptionExplanation: boolean;
  exceptionExplanationText?: string;
  exceptionAttachmentUrl?: string;
  scannedProposalUrl?: string;
  scannedQualityMinutesUrl?: string;
  scannedMinutesUrl?: string;
  councilReview?: CouncilReviewResponseDto;
  nominations: EmulationNominationDto[];
}

export interface CouncilAppraisalSummaryDto {
  periodId: string;
  academicYear: string;
  periodName: string;
  totalDepartments: number;
  totalDossiersSubmitted: number;
  totalEligibleLdttAllSchool: number;
  schoolCstdcsCeiling: number;
  totalCstdcsNominatedAllSchool: number;
  isSchoolCeilingExceeded: boolean;
  departments: DepartmentAppraisalItemDto[];
}

export interface EmulationDecisionRequestDto {
  periodId: string;
  decisionNumber: string;
  signDate: string;
  signerName: string;
  signerTitle?: string;
  documentUrl?: string;
  summary?: string;
}

export interface EmulationDecisionResponseDto {
  id: string;
  periodId: string;
  academicYear: string;
  periodName: string;
  decisionNumber: string;
  signDate: string;
  signerName: string;
  signerTitle: string;
  documentUrl?: string;
  summary?: string;
  totalLdttCount: number;
  totalCstdcsCount: number;
  totalCollectiveCount: number;
  status: EmulationDecisionStatus;
  issuedAt: string;
  createdAt: string;
  awardedIndividuals: EmulationNominationDto[];
  awardedCollectives: EmulationNominationDto[];
}

// =============================================================================
// PHASE 6: ANONYMOUS ELECTRONIC VOTING TYPES (ADR-010)
// =============================================================================

export type VoteSessionStatus = "CREATED" | "OPENED" | "CLOSED" | "PUBLISHED";
export type VoteChoice = "AGREE" | "DISAGREE" | "ABSTAIN";

export interface VoteCandidateDto {
  id: string;
  nominationId?: string;
  nomineeId: string;
  nomineeName: string;
  departmentId?: string;
  departmentName?: string;
  awardTitle: string;
  isRecused: boolean;
  recusalReason?: string;
  agreeVotes?: number;
  disagreeVotes?: number;
  abstainVotes?: number;
  voteRatio?: number;
  /** Vòng bầu CSTĐCS: null = bằng phiếu ở ngưỡng chỉ tiêu, chờ chủ trì chọn. */
  isPassed?: boolean | null;
  orderIndex?: number;
  /** Unit meeting rounds: the evaluation voted on and (round 1) the self rating. */
  evaluationId?: string;
  rating?: AnnualEvaluationRating;
}

export interface VoteSessionResponseDto {
  id: string;
  periodId: string;
  title: string;
  academicYear: string;
  status: VoteSessionStatus;
  totalEligibleVoters: number;
  totalParticipatedVoters: number;
  passingRatio: number;
  createdBy?: string;
  createdAt: string;
  openedAt?: string;
  closedAt?: string;
  publishedAt?: string;
  note?: string;
  departmentId?: string;
  expiresAt?: string;
  /** Unit meeting round; absent for the school council vote. */
  kind?: "UNIT_RATING" | "UNIT_CSTDCS" | "UNIT_CSTDCS_TIE" | "SCHOOL_CSTDCS" | "SCHOOL_CSTDCS_TIE";
  /** Họp đơn vị: số người dự họp (mẫu số tỷ lệ biểu quyết). */
  attendeeCount?: number | null;
  /** ELECTRONIC / PAPER (nhập kết quả phiếu giấy). */
  mode?: "ELECTRONIC" | "PAPER" | null;
  /** Mã phòng bỏ phiếu — chỉ người điều hành họp nhận được (để chiếu QR). */
  joinCode?: string | null;
  hasVoted: boolean;
  votedAt?: string;
  candidates: VoteCandidateDto[];
}

export interface CreateVoteSessionRequest {
  periodId: string;
  title: string;
  academicYear?: string;
  passingRatio?: number;
  totalEligibleVoters?: number;
  note?: string;
  nominationIds?: string[];
}

export interface CandidateVoteItem {
  candidateId: string;
  voteChoice: VoteChoice;
}

export interface SubmitBallotRequest {
  votes: CandidateVoteItem[];
  /** Mã phòng bỏ phiếu (QR tại cuộc họp) — bắt buộc với vòng họp đơn vị. */
  joinCode?: string;
}

export interface VotingResultsSummaryDto {
  sessionId: string;
  periodId: string;
  sessionTitle: string;
  academicYear: string;
  status: VoteSessionStatus;
  totalEligibleVoters: number;
  totalParticipatedVoters: number;
  voterParticipationRate: number;
  passingRatioThreshold: number;
  closedAt?: string;
  totalCandidates: number;
  passedCandidatesCount: number;
  failedCandidatesCount: number;
  passedCandidates: VoteCandidateDto[];
  failedCandidates: VoteCandidateDto[];
}

// --- Phase 7: Advanced Awards & Seniority Evaluation ---
export type ServicePeriodType =
  | "WORKING"
  | "UNPAID_LEAVE"
  | "DISCIPLINARY_SUSPENSION"
  | "MATERNITY_LEAVE"
  | "STUDY_ABROAD";

export type AdvancedAwardType =
  | "LAO_DONG_TIEN_TIEN"
  | "CHIEN_SI_THI_DUA_CO_SO"
  | "HOAN_THANH_XUAT_SAC_NHIEM_VU"
  | "HOAN_THANH_TOT_NHIEM_VU"
  | "CHIEN_SI_THI_DUA_BO"
  | "CHIEN_SI_THI_DUA_TOAN_QUOC"
  | "BANG_KHEN_BO"
  | "BANG_KHEN_THU_TUONG"
  | "HUAN_CHUONG_LAO_DONG"
  | "KY_NIEM_CHUONG_CONG_THUONG"
  | "KY_NIEM_CHUONG_GIAO_DUC";

export interface ServicePeriodDto {
  id?: string;
  userId?: string;
  personalId?: string;
  organizationName: string;
  departmentName?: string;
  positionTitle?: string;
  startDate: string;
  endDate?: string;
  periodType: ServicePeriodType;
  isHazardous?: boolean;
  notes?: string;
}

export interface HistoricalAwardDto {
  id?: string;
  userId?: string;
  personalId?: string;
  academicYear: string;
  awardType: AdvancedAwardType;
  decisionNumber?: string;
  decisionDate?: string;
  awardedBy?: string;
  hasInitiative?: boolean;
  initiativeName?: string;
  initiativeLevel?: string;
  notes?: string;
}

export interface SeniorityCalculationResultDto {
  userId: string;
  personalId?: string;
  fullName: string;
  departmentName?: string;
  calculationDate: string;
  totalWorkingDays: number;
  totalDeductedDays: number;
  netServiceDays: number;
  years: number;
  months: number;
  days: number;
  roundedYears: number;
  isHazardousJob: boolean;
  hazardousJobNote?: string;
  eligibleKyNiemChuongCongThuong: boolean;
  requiredYearsCongThuong: number;
  noteKyNiemChuongCongThuong?: string;
  eligibleKyNiemChuongGiaoDuc: boolean;
  requiredYearsGiaoDuc: number;
  noteKyNiemChuongGiaoDuc?: string;
  activeIntervals?: string[];
  deductedIntervals?: string[];
}

export interface AdvancedAwardCheckResultDto {
  userId: string;
  personalId?: string;
  fullName: string;
  departmentName?: string;
  targetAcademicYear: string;
  eligibleCsttBoCongThuong: boolean;
  csttBoReason?: string;
  consecutiveCstdcsYears?: string[];
  hasMinistryLevelInitiative?: boolean;
  eligibleBangKhenBo: boolean;
  bangKhenBoReason?: string;
  consecutiveHtxsnvYears?: string[];
  eligibleBangKhenThuTuong: boolean;
  bangKhenThuTuongReason?: string;
  consecutiveGoodYearsCount?: number;
  cstdcsCountInPeriod?: number;
  eligibleCstdToanQuoc: boolean;
  cstdToanQuocReason?: string;
  seniorityResult?: SeniorityCalculationResultDto;
}

export type CvFormType = "VIEN_CHUC" | "NGUOI_LAO_DONG";

export interface PersonalCvDto {
  id?: string;
  evaluationId?: string;
  userId?: string;
  academicYear?: string;
  cvType: CvFormType;
  currentPosition?: string;
  currentAcademicRank?: string;
  currentDegree?: string;
  salaryGrade?: string;
  familyCircumstance?: string;
  healthStatus?: string;
  assetsAndIncome?: string;
  foreignRelations?: string;
  updatedAt?: string;
}

/** Sáng kiến được công nhận cấp Trường trong năm học (module Sáng kiến). */
export interface ApprovedInnovationDto {
  id: string;
  name: string;
  academicYear: string;
  status: string;
  mainAuthor: boolean;
}
