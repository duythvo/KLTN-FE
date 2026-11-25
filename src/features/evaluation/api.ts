import { apiClient } from "@/lib/axios";

/** Các API xét lại điều kiện cả đơn vị (chạy engine CV 882 cho từng người) — lần đầu có thể > 15 giây với DB từ xa. */
export const HEAVY_TIMEOUT = 60_000;
import type {
  PeriodResponseDto,
  CreatePeriodRequest,
  EndStageEarlyRequestDto,
  UpdatePeriodRequestDto,
  PeriodStatus,
  MonthlyRatingBatchDto,
  MonthlyRatingImportResultDto,
  MonthlyRatingResponseDto,
  PersonalEligibilitySummaryDto,
  PersonalEvaluationRequestDto,
  PersonalEvaluationResponseDto,
  ApproveBatchResultDto,
  PartyCellReviewRequestDto,
  PartyCellReviewResponseDto,
  UnitEvaluationRequestDto,
  UnitEvaluationResponseDto,
  UnitPrecheckSummaryDto,
  EmulationDossierRequestDto,
  EmulationDossierResponseDto,
  AnnualEvaluationRating,
  CouncilAppraisalSummaryDto,
  CouncilReviewRequestDto,
  CouncilReviewResponseDto,
  PaperBallotResultDto,
  EmulationDecisionRequestDto,
  EmulationDecisionResponseDto,
  VoteSessionResponseDto,
  CreateVoteSessionRequest,
  SubmitBallotRequest,
  VotingResultsSummaryDto,
  ServicePeriodDto,
  HistoricalAwardDto,
  SeniorityCalculationResultDto,
  AdvancedAwardCheckResultDto,
  PersonalCvDto,
} from "@/services/evaluation.types";

export interface ApiResponse<T> {
  code: number;
  message?: string;
  result: T;
}

export const evaluationApi = {
  // Evaluation Periods
  /** Paged + filtered period list for the management table (newest first; CLOSED includes ARCHIVED). */
  searchPeriods: async (params: { keyword?: string; status?: string; page: number; size: number }): Promise<import("@/services/innovation.types").PageResponse<PeriodResponseDto>> => {
    const res = await apiClient.get<ApiResponse<import("@/services/innovation.types").PageResponse<PeriodResponseDto>>>("/api/ees/v1/periods/page", { params });
    return res.data.result;
  },

  getPeriods: async (): Promise<PeriodResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<PeriodResponseDto[]>>("/api/ees/v1/periods");
    return res.data.result;
  },

  /** Trang lộ trình: mã bước bắt buộc → đã hoàn thành (của người đang đăng nhập). */
  getWorkflowProgress: async (periodId: string): Promise<Record<string, boolean>> => {
    const res = await apiClient.get<ApiResponse<Record<string, boolean>>>(`/api/ees/v1/periods/${periodId}/workflow-progress`);
    return res.data.result ?? {};
  },

  /** Hồ sơ của tôi sau bình xét: các vòng bỏ phiếu, hồ sơ khoa lên trường, quyết định. */
  getMyJourney: async (periodId: string): Promise<import("./dossierSteps").MyJourney> => {
    const res = await apiClient.get<ApiResponse<import("./dossierSteps").MyJourney>>(`/api/ees/v1/periods/${periodId}/my-journey`);
    return res.data.result;
  },

  /** Trang Tổng quan: số liệu hồ sơ của đợt (toàn trường lọc theo đơn vị; lãnh đạo khoa chỉ đơn vị mình). */
  getStatistics: async (periodId: string, departmentId?: string): Promise<EvaluationStatistics> => {
    const res = await apiClient.get<ApiResponse<EvaluationStatistics>>(`/api/ees/v1/periods/${periodId}/statistics`, { params: { departmentId } });
    return res.data.result;
  },

  /** Tổng quan Chi bộ: Đảng viên quản lý cần nhận xét (Mẫu 03). */
  getPartyStatistics: async (periodId: string): Promise<PartyStatRow[]> => {
    const res = await apiClient.get<ApiResponse<PartyStatRow[]>>(`/api/ees/v1/periods/${periodId}/party-statistics`);
    return res.data.result ?? [];
  },

  getActivePeriod: async (): Promise<PeriodResponseDto> => {
    const res = await apiClient.get<ApiResponse<PeriodResponseDto>>("/api/ees/v1/periods/active");
    return res.data.result;
  },

  createPeriod: async (data: CreatePeriodRequest): Promise<PeriodResponseDto> => {
    const res = await apiClient.post<ApiResponse<PeriodResponseDto>>("/api/ees/v1/periods", data);
    return res.data.result;
  },

  /** Cảnh báo trước khi phát hành: đơn vị chưa có trưởng đơn vị, Đảng viên quản lý chưa có người nhận xét chi bộ. */
  getPeriodReadiness: async (): Promise<string[]> => {
    const res = await apiClient.get<ApiResponse<string[]>>("/api/ees/v1/periods/readiness");
    return res.data.result ?? [];
  },

  updatePeriodStatus: async (periodId: string, status: PeriodStatus): Promise<PeriodResponseDto> => {
    const res = await apiClient.patch<ApiResponse<PeriodResponseDto>>(
      `/api/ees/v1/periods/${periodId}/status?status=${status}`
    );
    return res.data.result;
  },

  endStageEarly: async (periodId: string, data?: EndStageEarlyRequestDto): Promise<PeriodResponseDto> => {
    const res = await apiClient.post<ApiResponse<PeriodResponseDto>>(
      `/api/ees/v1/periods/${periodId}/end-stage-early`,
      data || {}
    );
    return res.data.result;
  },

  updatePeriod: async (periodId: string, data: UpdatePeriodRequestDto): Promise<PeriodResponseDto> => {
    const res = await apiClient.put<ApiResponse<PeriodResponseDto>>(
      `/api/ees/v1/periods/${periodId}`,
      data
    );
    return res.data.result;
  },

  // Monthly Ratings
  /** allowAfterFreeze: TC-HC xác nhận vẫn nạp sau khi danh sách bình xét đã chốt (backend trả mã 3018 nếu chưa xác nhận). */
  importMonthlyRatings: async (file: File, periodId: string, allowAfterFreeze = false, allowBlank = false): Promise<MonthlyRatingImportResultDto> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("periodId", periodId);
    if (allowAfterFreeze) formData.append("allowAfterFreeze", "true");
    if (allowBlank) formData.append("allowBlank", "true");

    const res = await apiClient.post<ApiResponse<MonthlyRatingImportResultDto>>(
      "/api/ees/v1/monthly-ratings/import",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 120_000, // 120 seconds timeout for large excel import
      }
    );
    return res.data.result;
  },

  /** Lô nạp điểm tháng của đợt (Thư ký Khoa chỉ thấy đơn vị mình). */
  listMonthlyRatingBatches: async (periodId: string): Promise<MonthlyRatingBatchDto[]> => {
    const res = await apiClient.get<ApiResponse<MonthlyRatingBatchDto[]>>("/api/ees/v1/monthly-ratings/batches", { params: { periodId } });
    return res.data.result;
  },

  /** Chi tiết lô kèm danh sách điểm (xem trước khi ban hành). */
  getMonthlyRatingBatch: async (batchId: string): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.get<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}`);
    return res.data.result;
  },

  /** TC-HC ban hành lô: điểm có hiệu lực và cán bộ nhận thông báo. */
  publishMonthlyRatingBatch: async (batchId: string, allowAfterFreeze = false): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.post<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}/publish`,
      undefined, { params: allowAfterFreeze ? { allowAfterFreeze: true } : undefined });
    return res.data.result;
  },

  /** TC-HC trả lại lô kèm lý do (bắt buộc). */
  rejectMonthlyRatingBatch: async (batchId: string, reason: string): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.post<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}/reject`, { reason });
    return res.data.result;
  },

  /** Lô nháp: xác nhận (hoặc bỏ) "không được đánh giá" cho người có tháng trống; userIds rỗng = tất cả. */
  confirmMonthlyRatingMissing: async (batchId: string, userIds: string[], confirmed = true): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.post<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}/confirm-missing`, { userIds, confirmed });
    return res.data.result;
  },

  /** Trưởng khoa tiếp quản lô nháp của đơn vị (người nạp vắng mặt). */
  takeOverMonthlyRatingBatch: async (batchId: string): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.post<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}/take-over`);
    return res.data.result;
  },

  /** TC-HC sửa một ô (cán bộ, tháng) của lô trước khi ban hành; rating rỗng = để trống tháng. */
  editMonthlyRatingBatchCell: async (batchId: string, cell: { userId: string; month: number; rating: string;
    disciplineLevel?: string | null; disciplineDecision?: string | null }): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.put<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}/cells`,
      { ...cell, month: String(cell.month), disciplineLevel: cell.disciplineLevel ?? "", disciplineDecision: cell.disciplineDecision ?? "" });
    return res.data.result;
  },

  /** TC-HC sửa kỷ luật của một cán bộ trong lô (gắn với tháng có xếp loại); disciplineLevel rỗng = không kỷ luật. */
  editMonthlyRatingBatchDiscipline: async (batchId: string, d: { userId: string; month: number; disciplineLevel: string;
    disciplineDecision?: string }): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.put<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}/discipline`,
      { ...d, month: String(d.month), disciplineDecision: d.disciplineDecision ?? "" });
    return res.data.result;
  },

  /** Gửi lô nháp cho Phòng TC-HC (sau khi gửi không sửa được, trừ khi bị trả về). */
  submitMonthlyRatingBatch: async (batchId: string): Promise<MonthlyRatingBatchDto> => {
    const res = await apiClient.post<ApiResponse<MonthlyRatingBatchDto>>(`/api/ees/v1/monthly-ratings/batches/${batchId}/submit`);
    return res.data.result;
  },

  /** Tải file mẫu nhập điểm tháng (lưu trên MinIO, qua API có kiểm tra quyền). */
  downloadMonthlyRatingTemplate: async (): Promise<void> => {
    const res = await apiClient.get<Blob>("/api/ees/v1/monthly-ratings/template", { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = "danh_gia_thang_chuan.xlsx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  /** Tải lên bản scan chữ ký khi nộp hộ (PDF/JPG/PNG ≤ 10 MB); trả về object key để gửi kèm khi lưu / nộp. */
  uploadProxySignature: async (file: File, periodId: string): Promise<{ objectKey: string; fileName: string }> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("periodId", periodId);
    const res = await apiClient.post<ApiResponse<{ objectKey: string; fileName: string }>>(
      "/api/ees/v1/personal-evaluations/proxy-signature",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return res.data.result;
  },

  /** Mở bản scan chữ ký nộp hộ đã lưu của một hồ sơ trong tab mới. */
  openProxySignature: async (evaluationId: string): Promise<void> => {
    const res = await apiClient.get<Blob>(`/api/ees/v1/personal-evaluations/${evaluationId}/proxy-signature`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  getMonthlyRatings: async (periodId: string, userId?: string): Promise<MonthlyRatingResponseDto[]> => {
    const params = new URLSearchParams();
    params.append("periodId", periodId);
    if (userId) {
      params.append("userId", userId);
    }
    const res = await apiClient.get<ApiResponse<MonthlyRatingResponseDto[]>>(
      `/api/ees/v1/monthly-ratings?${params.toString()}`
    );
    return res.data.result;
  },

  // Personal Eligibility Check
  getMyEligibility: async (periodId: string): Promise<PersonalEligibilitySummaryDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEligibilitySummaryDto>>(
      `/api/ees/v1/evaluation/eligibility/me?periodId=${periodId}`
    );
    return res.data.result;
  },

  getUserEligibility: async (userId: string, periodId: string): Promise<PersonalEligibilitySummaryDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEligibilitySummaryDto>>(
      `/api/ees/v1/evaluation/eligibility/user/${userId}?periodId=${periodId}`
    );
    return res.data.result;
  },

  // ─── Phase 2: Personal Evaluations (Module 1) ──────────────────────────────────

  getMyEvaluation: async (periodId: string): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto>>(
      `/api/ees/v1/personal-evaluations/my-dossier?periodId=${periodId}`
    );
    return res.data.result;
  },

  saveDraft: async (data: PersonalEvaluationRequestDto): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<PersonalEvaluationResponseDto>>(
      "/api/ees/v1/personal-evaluations/draft",
      data
    );
    return res.data.result;
  },

  submitEvaluation: async (data: PersonalEvaluationRequestDto): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<PersonalEvaluationResponseDto>>(
      "/api/ees/v1/personal-evaluations/submit",
      data
    );
    return res.data.result;
  },

  getEvaluationById: async (id: string): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto>>(
      `/api/ees/v1/personal-evaluations/${id}`
    );
    return res.data.result;
  },

  submitPartyCellReview: async (data: PartyCellReviewRequestDto): Promise<PartyCellReviewResponseDto> => {
    const res = await apiClient.post<ApiResponse<PartyCellReviewResponseDto>>(
      "/api/ees/v1/personal-evaluations/party-review",
      data
    );
    return res.data.result;
  },

  returnEvaluation: async (id: string, reason: string): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<PersonalEvaluationResponseDto>>(
      `/api/ees/v1/personal-evaluations/${id}/return?reason=${encodeURIComponent(reason)}`
    );
    return res.data.result;
  },

  /** Trưởng đơn vị duyệt hồ sơ → vào danh sách bình xét thi đua cá nhân. */
  approveEvaluation: async (id: string): Promise<PersonalEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<PersonalEvaluationResponseDto>>(
      `/api/ees/v1/personal-evaluations/${id}/approve`
    );
    return res.data.result;
  },

  /** Duyệt hàng loạt; hồ sơ không duyệt được bị bỏ qua kèm lý do. */
  approveEvaluations: async (ids: string[]): Promise<ApproveBatchResultDto> => {
    const res = await apiClient.post<ApiResponse<ApproveBatchResultDto>>(
      `/api/ees/v1/personal-evaluations/approve-batch`, ids
    );
    return res.data.result;
  },

  getDepartmentEvaluations: async (
    departmentId: string,
    periodId: string
  ): Promise<PersonalEvaluationResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto[]>>(
      `/api/ees/v1/personal-evaluations/department/${departmentId}?periodId=${periodId}`
    );
    return res.data.result;
  },

  getPartyCellEvaluations: async (
    partyCellId: string,
    periodId: string
  ): Promise<PersonalEvaluationResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<PersonalEvaluationResponseDto[]>>(
      `/api/ees/v1/personal-evaluations/party-cell/${partyCellId}?periodId=${periodId}`
    );
    return res.data.result;
  },

  // ─── Phase 3: Unit Evaluation (Module 2) ──────────────────────────────────

  getUnitEvaluation: async (
    periodId: string,
    departmentId: string
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.get<ApiResponse<UnitEvaluationResponseDto>>(
      `/api/ees/v1/unit-evaluations?periodId=${periodId}&departmentId=${departmentId}`
    );
    return res.data.result;
  },

  saveUnitEvaluationDraft: async (
    data: UnitEvaluationRequestDto
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      "/api/ees/v1/unit-evaluations/draft",
      data
    );
    return res.data.result;
  },

  submitUnitEvaluation: async (
    data: UnitEvaluationRequestDto
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      "/api/ees/v1/unit-evaluations/submit",
      data
    );
    return res.data.result;
  },

  getUnitPrecheckSummary: async (
    periodId: string,
    departmentId: string
  ): Promise<UnitPrecheckSummaryDto> => {
    const res = await apiClient.get<ApiResponse<UnitPrecheckSummaryDto>>(
      `/api/ees/v1/unit-evaluations/precheck-summary?periodId=${periodId}&departmentId=${departmentId}`,
      { timeout: HEAVY_TIMEOUT }
    );
    return res.data.result;
  },

  appraiseUnitEvaluation: async (
    id: string,
    appraisalScore: number,
    appraisalRating: AnnualEvaluationRating,
    appraisalComment?: string
  ): Promise<UnitEvaluationResponseDto> => {
    const params = new URLSearchParams({
      appraisalScore: appraisalScore.toString(),
      appraisalRating,
      ...(appraisalComment ? { appraisalComment } : {}),
    });
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      `/api/ees/v1/unit-evaluations/${id}/appraise?${params.toString()}`
    );
    return res.data.result;
  },

  returnUnitEvaluation: async (
    id: string,
    reason: string
  ): Promise<UnitEvaluationResponseDto> => {
    const res = await apiClient.post<ApiResponse<UnitEvaluationResponseDto>>(
      `/api/ees/v1/unit-evaluations/${id}/return?reason=${encodeURIComponent(reason)}`
    );
    return res.data.result;
  },

  // ─── Phase 3: Emulation Dossier (Module 3) ────────────────────────────────

  getEmulationDossier: async (
    periodId: string,
    departmentId: string
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.get<ApiResponse<EmulationDossierResponseDto>>(
      `/api/ees/v1/emulation-dossiers?periodId=${periodId}&departmentId=${departmentId}`,
      { timeout: HEAVY_TIMEOUT }
    );
    return res.data.result;
  },

  saveEmulationDossierDraft: async (
    data: EmulationDossierRequestDto
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      "/api/ees/v1/emulation-dossiers/draft",
      data
    );
    return res.data.result;
  },

  submitEmulationDossier: async (
    data: EmulationDossierRequestDto
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      "/api/ees/v1/emulation-dossiers/submit",
      data
    );
    return res.data.result;
  },

  approveEmulationDossier: async (
    id: string,
    councilNote?: string
  ): Promise<EmulationDossierResponseDto> => {
    const params = councilNote ? `?councilNote=${encodeURIComponent(councilNote)}` : "";
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      `/api/ees/v1/emulation-dossiers/${id}/approve${params}`
    );
    return res.data.result;
  },

  /** Tải bản scan có chữ ký của hồ sơ đơn vị (PDF/JPG/PNG) — trả key lưu vào các trường scanned*Url (PHASE-10 WP3). */
  uploadDossierScan: async (file: File, periodId: string, departmentId: string): Promise<{ objectKey: string; fileName: string }> => {
    const form = new FormData();
    form.append("file", file);
    form.append("periodId", periodId);
    form.append("departmentId", departmentId);
    const res = await apiClient.post<ApiResponse<{ objectKey: string; fileName: string }>>(
      "/api/ees/v1/emulation-dossiers/scans", form, { headers: { "Content-Type": "multipart/form-data" } });
    return res.data.result;
  },

  /** Mở bản scan đã tải lên (cần đăng nhập nên tải qua blob). */
  /** File đã sinh và lưu lúc nộp hồ sơ đơn vị. */
  getDossierScan: async (key: string): Promise<Blob> =>
    (await apiClient.get<Blob>("/api/ees/v1/emulation-dossiers/scans", { params: { key }, responseType: "blob" })).data,

  /** Ghi nhận file bộ hồ sơ đã nộp (chỉ thêm mã còn thiếu, không ghi đè); trả về toàn bộ danh sách đã lưu. */
  addArchivedFiles: async (dossierId: string, files: Record<string, string>) =>
    (await apiClient.post<ApiResponse<Record<string, string>>>(`/api/ees/v1/emulation-dossiers/${dossierId}/archived-files`, files)).data.result,

  /** Hồ sơ đơn vị đã nộp qua các đợt (trưởng đơn vị: đơn vị mình; TC-HC: mọi đơn vị). */
  getSubmittedUnitDossiers: async () =>
    (await apiClient.get<ApiResponse<{ periodId: string; periodName: string; academicYear: string; periodStatus: string;
      departmentId: string; departmentName: string; status: string; submittedAt?: string | null }[]>>("/api/ees/v1/submitted-dossiers/units")).data.result,
  /** Hồ sơ cá nhân đã nộp của chính mình qua các đợt. */
  getMySubmittedDossiers: async () =>
    (await apiClient.get<ApiResponse<{ evaluationId: string; periodId: string; periodName: string; academicYear: string;
      periodStatus: string; status: string; submittedAt?: string | null; files: Record<string, string> }[]>>("/api/ees/v1/submitted-dossiers/mine")).data.result,

  openDossierScan: async (key: string): Promise<void> => {
    const res = await apiClient.get<Blob>("/api/ees/v1/emulation-dossiers/scans", { params: { key }, responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  // PHASE-14: thư ký cuộc họp ký biên bản bằng chữ ký Profile
  requestMinutesSignature: async (periodId: string, departmentId: string): Promise<EmulationDossierResponseDto> =>
    (await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      `/api/ees/v1/emulation-dossiers/minutes/request?periodId=${periodId}&departmentId=${departmentId}`)).data.result,
  saveMinutesInfo: async (dossierId: string, body: Partial<Record<"meetingDate" | "meetingLocation" | "meetingEndTime" | "meetingAgreeCount" | "chairmanPosition" | "secretaryPosition", string>>): Promise<MinutesInfo> =>
    (await apiClient.put<ApiResponse<MinutesInfo>>(`/api/ees/v1/emulation-dossiers/${dossierId}/minutes`, body)).data.result,
  getMinutes: async (dossierId: string): Promise<MinutesInfo> =>
    (await apiClient.get<ApiResponse<MinutesInfo>>(`/api/ees/v1/emulation-dossiers/${dossierId}/minutes`)).data.result,
  signMinutes: async (dossierId: string, signature?: string): Promise<MinutesInfo> =>
    (await apiClient.post<ApiResponse<MinutesInfo>>(`/api/ees/v1/emulation-dossiers/${dossierId}/minutes/sign`, { signature })).data.result,
  rejectMinutes: async (dossierId: string, reason: string): Promise<MinutesInfo> =>
    (await apiClient.post<ApiResponse<MinutesInfo>>(`/api/ees/v1/emulation-dossiers/${dossierId}/minutes/reject`, { reason })).data.result,

  // PHASE-14: nhận xét của lãnh đạo (Mẫu 01/02 III)
  getLeaderComments: async (periodId: string, departmentId: string): Promise<LeaderComments> =>
    (await apiClient.get<ApiResponse<LeaderComments>>(`/api/ees/v1/emulation-dossiers/leader-comments?periodId=${periodId}&departmentId=${departmentId}`)).data.result,
  applyLeaderComment: async (body: { periodId: string; departmentId: string; evaluationIds: string[]; comment: string }): Promise<LeaderComments> =>
    (await apiClient.put<ApiResponse<LeaderComments>>("/api/ees/v1/emulation-dossiers/leader-comments", body)).data.result,

  // PHASE-15 ①: Nhà trường thẩm định từng khoa
  getSchoolPeople: async (dossierId: string): Promise<SchoolPeople> =>
    (await apiClient.get<ApiResponse<SchoolPeople>>(`/api/ees/v1/council/dossiers/${dossierId}/people`, { timeout: HEAVY_TIMEOUT })).data.result,
  applySchoolReview: async (body: { dossierId: string; evaluationIds: string[]; comment?: string | null; rating?: string | null; ratingNote?: string }): Promise<SchoolPeople> =>
    (await apiClient.put<ApiResponse<SchoolPeople>>("/api/ees/v1/council/school-review", body, { timeout: HEAVY_TIMEOUT })).data.result,
  markSchoolReviewed: async (dossierId: string, evaluationId: string, reviewed: boolean): Promise<SchoolPeople> =>
    (await apiClient.put<ApiResponse<SchoolPeople>>("/api/ees/v1/council/school-review/reviewed", { dossierId, evaluationId, reviewed }, { timeout: HEAVY_TIMEOUT })).data.result,

  getSchoolCollective: async (dossierId: string): Promise<SchoolCollective> =>
    (await apiClient.get<ApiResponse<SchoolCollective>>(`/api/ees/v1/council/dossiers/${dossierId}/collective`)).data.result,
  saveSchoolCollective: async (body: { dossierId: string; schoolCriteriaJson: string; rating: string; ratingNote: string; title: string; titleNote: string }): Promise<SchoolCollective> =>
    (await apiClient.put<ApiResponse<SchoolCollective>>("/api/ees/v1/council/dossiers/collective", body)).data.result,
  getSchoolMissing: async (dossierId: string): Promise<string[]> =>
    (await apiClient.get<ApiResponse<string[]>>(`/api/ees/v1/council/dossiers/${dossierId}/missing`, { timeout: HEAVY_TIMEOUT })).data.result ?? [],
  concludeSchoolReview: async (dossierId: string, approve: boolean, reason: string) =>
    (await apiClient.post<ApiResponse<{ status: string }>>("/api/ees/v1/council/dossiers/conclude", { dossierId, approve, reason }, { timeout: HEAVY_TIMEOUT })).data.result,

  // PHASE-15 ③④
  getFinalList: async (periodId: string): Promise<FinalList> =>
    (await apiClient.get<ApiResponse<FinalList>>("/api/ees/v1/council/final-list", { params: { periodId }, timeout: HEAVY_TIMEOUT })).data.result,
  getDecision: async (periodId: string): Promise<SchoolDecision | null> =>
    (await apiClient.get<ApiResponse<SchoolDecision | null>>("/api/ees/v1/council/decision", { params: { periodId } })).data.result ?? null,
  issueDecision: async (body: { periodId: string; decisionNumber: string; signerTitle?: string; summary?: string; signerName?: string }): Promise<SchoolDecision> =>
    (await apiClient.post<ApiResponse<SchoolDecision>>("/api/ees/v1/council/decision", body, { timeout: HEAVY_TIMEOUT })).data.result,

  returnEmulationDossier: async (
    id: string,
    reason: string
  ): Promise<EmulationDossierResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDossierResponseDto>>(
      `/api/ees/v1/emulation-dossiers/${id}/return?reason=${encodeURIComponent(reason)}`
    );
    return res.data.result;
  },

  // ─── Phase 4: Council Appraisal & Emulation Decision (Module 4) ────────────

  /** Tiến độ thẩm định từng đơn vị (kể cả chưa nộp: status null). */
  getSchoolReviewProgress: async (periodId: string): Promise<SchoolUnitProgress[]> => {
    const res = await apiClient.get<ApiResponse<SchoolUnitProgress[]>>("/api/ees/v1/council/school-review/progress", { params: { periodId } });
    return res.data.result ?? [];
  },

  getCouncilAppraisalSummary: async (
    periodId: string
  ): Promise<CouncilAppraisalSummaryDto> => {
    const res = await apiClient.get<ApiResponse<CouncilAppraisalSummaryDto>>(
      `/api/ees/v1/council/appraisal-summary?periodId=${periodId}`
    );
    return res.data.result;
  },

  reviewCouncilDossier: async (
    data: CouncilReviewRequestDto
  ): Promise<CouncilReviewResponseDto> => {
    const res = await apiClient.post<ApiResponse<CouncilReviewResponseDto>>(
      "/api/ees/v1/council/review",
      data
    );
    return res.data.result;
  },

  recordPaperBallots: async (
    periodId: string,
    items: PaperBallotResultDto[]
  ): Promise<PaperBallotResultDto[]> => {
    const res = await apiClient.post<ApiResponse<PaperBallotResultDto[]>>(
      `/api/ees/v1/council/paper-ballot?periodId=${periodId}`,
      items
    );
    return res.data.result;
  },

  getPaperBallots: async (
    periodId: string
  ): Promise<PaperBallotResultDto[]> => {
    const res = await apiClient.get<ApiResponse<PaperBallotResultDto[]>>(
      `/api/ees/v1/council/paper-ballot?periodId=${periodId}`
    );
    return res.data.result;
  },

  issueEmulationDecision: async (
    data: EmulationDecisionRequestDto
  ): Promise<EmulationDecisionResponseDto> => {
    const res = await apiClient.post<ApiResponse<EmulationDecisionResponseDto>>(
      "/api/ees/v1/council/decision",
      data
    );
    return res.data.result;
  },

  getEmulationDecision: async (
    periodId: string
  ): Promise<EmulationDecisionResponseDto> => {
    const res = await apiClient.get<ApiResponse<EmulationDecisionResponseDto>>(
      `/api/ees/v1/council/decision?periodId=${periodId}`
    );
    return res.data.result;
  },

  // Anonymous Electronic Voting (Phase 6 - ADR-010)
  getVoteSessions: async (periodId?: string): Promise<VoteSessionResponseDto[]> => {
    const res = await apiClient.get<ApiResponse<VoteSessionResponseDto[]>>("/api/ees/v1/voting/sessions", {
      params: periodId ? { periodId } : undefined,
    });
    return res.data.result;
  },

  getVoteSessionDetail: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.get<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}`
    );
    return res.data.result;
  },

  createVoteSession: async (data: CreateVoteSessionRequest): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      "/api/ees/v1/voting/sessions",
      data
    );
    return res.data.result;
  },

  openVoteSession: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/open`
    );
    return res.data.result;
  },

  closeVoteSession: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/close`
    );
    return res.data.result;
  },

  publishVoteResults: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/publish`
    );
    return res.data.result;
  },

  submitBallot: async (sessionId: string, data: SubmitBallotRequest): Promise<string> => {
    const res = await apiClient.post<ApiResponse<string>>(
      `/api/ees/v1/voting/sessions/${sessionId}/vote`,
      data
    );
    return res.data.result;
  },

  getVoteResultsSummary: async (sessionId: string): Promise<VotingResultsSummaryDto> => {
    const res = await apiClient.get<ApiResponse<VotingResultsSummaryDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/results`
    );
    return res.data.result;
  },

  simulateVoteSession: async (sessionId: string): Promise<VoteSessionResponseDto> => {
    const res = await apiClient.post<ApiResponse<VoteSessionResponseDto>>(
      `/api/ees/v1/voting/sessions/${sessionId}/simulate-votes`
    );
    return res.data.result;
  },

  // --- Phase 7: Seniority & Advanced Awards ---
  calculateSeniority: async (userId: string, calculationDate?: string): Promise<SeniorityCalculationResultDto> => {
    const params = calculationDate ? `?calculationDate=${calculationDate}` : "";
    const res = await apiClient.get<ApiResponse<SeniorityCalculationResultDto>>(
      `/api/ees/v1/seniority/${userId}${params}`
    );
    return res.data.result;
  },

  getServicePeriods: async (userId: string): Promise<ServicePeriodDto[]> => {
    const res = await apiClient.get<ApiResponse<ServicePeriodDto[]>>(
      `/api/ees/v1/seniority/${userId}/periods`
    );
    return res.data.result;
  },

  addServicePeriod: async (data: ServicePeriodDto): Promise<ServicePeriodDto> => {
    const res = await apiClient.post<ApiResponse<ServicePeriodDto>>(
      "/api/ees/v1/seniority/periods",
      data
    );
    return res.data.result;
  },

  deleteServicePeriod: async (id: string): Promise<string> => {
    const res = await apiClient.delete<ApiResponse<string>>(
      `/api/ees/v1/seniority/periods/${id}`
    );
    return res.data.result;
  },

  seedSeniority: async (userId: string): Promise<SeniorityCalculationResultDto> => {
    const res = await apiClient.post<ApiResponse<SeniorityCalculationResultDto>>(
      `/api/ees/v1/seniority/${userId}/seed`
    );
    return res.data.result;
  },

  checkAdvancedAwards: async (userId: string, academicYear?: string): Promise<AdvancedAwardCheckResultDto> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.get<ApiResponse<AdvancedAwardCheckResultDto>>(
      `/api/ees/v1/advanced-awards/check/${userId}${params}`
    );
    return res.data.result;
  },

  getAllEligibleAdvancedCandidates: async (academicYear?: string): Promise<AdvancedAwardCheckResultDto[]> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.get<ApiResponse<AdvancedAwardCheckResultDto[]>>(
      `/api/ees/v1/advanced-awards/candidates${params}`
    );
    return res.data.result;
  },

  getHistoricalAwards: async (userId: string): Promise<HistoricalAwardDto[]> => {
    const res = await apiClient.get<ApiResponse<HistoricalAwardDto[]>>(
      `/api/ees/v1/advanced-awards/${userId}/history`
    );
    return res.data.result;
  },

  addHistoricalAward: async (data: HistoricalAwardDto): Promise<HistoricalAwardDto> => {
    const res = await apiClient.post<ApiResponse<HistoricalAwardDto>>(
      "/api/ees/v1/advanced-awards/history",
      data
    );
    return res.data.result;
  },

  deleteHistoricalAward: async (id: string): Promise<string> => {
    const res = await apiClient.delete<ApiResponse<string>>(
      `/api/ees/v1/advanced-awards/history/${id}`
    );
    return res.data.result;
  },

  seedHistoricalAwards: async (userId: string, academicYear?: string): Promise<AdvancedAwardCheckResultDto> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.post<ApiResponse<AdvancedAwardCheckResultDto>>(
      `/api/ees/v1/advanced-awards/${userId}/seed${params}`
    );
    return res.data.result;
  },

  // Personal CV Supplementary
  getPersonalCv: async (academicYear?: string): Promise<PersonalCvDto> => {
    const params = academicYear ? `?academicYear=${academicYear}` : "";
    const res = await apiClient.get<ApiResponse<PersonalCvDto>>(
      `/api/ees/v1/personal-cv${params}`
    );
    return res.data.result;
  },

  savePersonalCv: async (data: PersonalCvDto): Promise<PersonalCvDto> => {
    const res = await apiClient.post<ApiResponse<PersonalCvDto>>(
      "/api/ees/v1/personal-cv",
      data
    );
    return res.data.result;
  },

  // Dev & Testing Utilities
  /** Sinh hồ sơ kê khai đã nộp cho các khoa (người đã nộp thì bỏ qua) — trả về danh sách đã tạo. */
  seedDeclarations: async (departmentCodes: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams({ departmentCodes });
    if (periodId) params.append("periodId", periodId);
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/seed-declarations?${params.toString()}`);
    return res.data.result;
  },

  seedDepartmentEvaluations: async (departmentCode?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (departmentCode) params.append("departmentCode", departmentCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/seed-department-evaluations${qs}`);
    return res.data.result;
  },

  seedPartyReviews: async (partyCellCode?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (partyCellCode) params.append("partyCellCode", partyCellCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/seed-party-reviews${qs}`);
    return res.data.result;
  },

  seedUnitVoting: async (departmentCode?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (departmentCode) params.append("departmentCode", departmentCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/seed-unit-voting${qs}`);
    return res.data.result;
  },

  resetMyEvaluationDraft: async (personalId?: string, periodId?: string): Promise<string> => {
    const params = new URLSearchParams();
    if (personalId) params.append("personalId", personalId);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.post<ApiResponse<string>>(`/api/ees/v1/dev/reset-my-evaluation${qs}`);
    return res.data.result;
  },

  getDepartmentSeedSummary: async (departmentCode?: string, periodId?: string): Promise<Record<string, unknown>> => {
    const params = new URLSearchParams();
    if (departmentCode) params.append("departmentCode", departmentCode);
    if (periodId) params.append("periodId", periodId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiClient.get<ApiResponse<Record<string, unknown>>>(`/api/ees/v1/dev/department-summary${qs}`);
    return res.data.result;
  },
};

/** Biên bản họp thi đua để thư ký cuộc họp xem và ký (PHASE-14). */
export interface MinutesInfo {
  dossierId: string;
  periodId: string;
  departmentId: string;
  periodName: string;
  academicYear: string;
  departmentName: string;
  meetingDate: string;
  meetingLocation: string;
  meetingEndTime: string;
  agreeCount: string;
  attendeeCount: number | null;
  absentCount: number | null;
  unitTitleProposed: string | null;
  ldttCount: number;
  cstdcsCount: number;
  chairmanName: string;
  secretaryName: string;
  requested: boolean;
  signed: boolean;
  signedAt: string | null;
  /** Chữ ký thư ký đã chèn vào biên bản (null khi chưa ký / cần ký lại). */
  signature?: string | null;
  rejectReason: string | null;
  editable: boolean;
  /** Người đang xem là thư ký cuộc họp của hồ sơ này. */
  isSecretary: boolean;
  /** Được sửa thông tin cuộc họp (thư ký của hồ sơ hoặc quản lý đơn vị, hồ sơ chưa nộp). */
  canEdit: boolean;
  chairmanPosition: string;
  secretaryPosition: string;
  /** Lý do chưa ký được (rỗng = ký được). */
  signBlockers: string[];
}

/** Nhận xét của lãnh đạo / ý kiến tập thể từng người (Mẫu 01/02 III). */
export interface LeaderCommentRow {
  evaluationId: string;
  userId: string;
  fullName: string;
  personalId: string;
  rating: string | null;
  rerated: boolean;
  cstdcs: boolean;
  collectiveOpinion: string;
  leaderComment: string | null;
  /** Hồ sơ của chính trưởng đơn vị: không nhận xét lãnh đạo, Mẫu 01 III.2 + chữ ký để trống. */
  leaderSelf?: boolean;
}
export interface LeaderComments {
  meetingFinished: boolean;
  editable: boolean;
  leaderName: string;
  rows: LeaderCommentRow[];
}

/** PHASE-15: một cá nhân trong hồ sơ khoa khi Nhà trường thẩm định. */
export interface SchoolPersonRow {
  evaluationId: string;
  userId: string;
  fullName: string;
  personalId: string;
  formType: string;
  unitRating: string | null;
  ldtt: boolean;
  /** A: khoa đề nghị (trong suất 15%); B: đạt > 50% ở khoa nhưng trượt suất. */
  cstdcsGroup: "A" | "B" | null;
  unitVoteRatio: number | null;
  hasMau06: boolean;
  ldttCheck: { eligible: boolean; reasons: string[] };
  cstdcsCheck: { eligible: boolean; reasons: string[] };
  schoolRating: string | null;
  schoolComment: string | null;
  schoolRatingNote: string | null;
  schoolReviewed: boolean;
}
export interface SchoolPeople {
  dossierId: string;
  periodId: string;
  departmentId: string;
  status: string;
  editable: boolean;
  rows: SchoolPersonRow[];
}

/** PHASE-15 ①b: phiếu đơn vị (Mẫu 07) khi Nhà trường thẩm định. */
export interface SchoolCollective {
  editable: boolean;
  unitCriteriaJson: string | null;
  proposedRating: string | null;
  ratingCap: string | null;
  capReason: string | null;
  schoolCriteriaJson: string | null;
  schoolRating: string | null;
  schoolRatingNote: string | null;
  unitTitleProposed: string;
  schoolTitle: string | null;
  schoolTitleNote: string | null;
  collectiveReportJson: string | null;
}

/** PHASE-15 ④: quyết định đã ký (chữ ký dùng điền QĐ, mục IV Mẫu 01/02, phần BGH Mẫu 07). */
export interface SchoolDecision {
  id: string;
  periodId: string;
  academicYear: string;
  decisionNumber: string;
  signDate: string;
  signerName: string;
  signerTitle: string;
  signature: string;
  summary?: string;
  totalLdttCount: number;
  totalCstdcsCount: number;
  totalCollectiveCount: number;
}
export interface FinalPerson extends SchoolPersonRow {
  departmentId: string;
  departmentName: string;
  finalRating: string | null;
  isLdtt: boolean;
  isCstdcs: boolean;
}
export interface FinalList {
  pool: import("@/features/evaluation/meeting/schoolVoteApi").SchoolPool;
  voteFinished: boolean;
  meetingDate: string | null;
  attendeeCount: number | null;
  candidates: { evaluationId: string; fullName: string; departmentName: string; agree: number; ratio: number; passed: boolean | null }[];
  people: FinalPerson[];
  collectives: { departmentId: string; departmentName: string; rating: string | null; title: string | null; titleLabel: string | null }[];
}

export interface EvaluationStatistics {
  staff: number;
  notStarted: number;
  byStatus: Record<string, number>;
  ratings: Record<string, number>;
  titles: Record<string, number>;
  units: { id: string; name: string; staff: number; submitted: number; approved: number; reviewed: number; unitEvaluationStatus?: string | null; dossierStatus?: string | null }[];
  /** Chỉ trang đơn vị: người cần đôn đốc. category: NOT_STARTED | DRAFT | RETURNED | WAITING. */
  followUps: { userId: string; fullName: string; personalId?: string; category: string; evaluationId?: string | null; note?: string | null }[];
  /** Chỉ trang toàn trường: trần CSTĐCS (20% LĐTT). */
  quota?: { ready: boolean; ldtt: number; ceiling: number; groupA: number } | null;
  /** Chỉ trang đơn vị: từng hồ sơ đã nộp. */
  submittedList: { fullName: string; personalId?: string | null; selfRating?: string | null; titles: string[]; unitRating?: string | null; schoolRating?: string | null; status: string }[];
  /** Chỉ trang đơn vị: đơn vị tự đánh giá so với Nhà trường duyệt. */
  unitResult?: { proposedRating?: string | null; titleProposed?: string | null; schoolRating?: string | null; schoolTitle?: string | null; unitEvaluationStatus?: string | null; dossierStatus?: string | null } | null;
}

export interface PartyStatRow {
  evaluationId: string;
  fullName: string;
  personalId?: string | null;
  departmentName?: string | null;
  submitted: boolean;
  reviewed: boolean;
}

export interface SchoolUnitProgress {
  departmentId: string;
  departmentName: string;
  dossierId?: string | null;
  /** null = chưa nộp (chưa có hồ sơ hoặc còn nháp). */
  status?: string | null;
  people: number;
  withComment: number;
  groupA: number;
  groupAReviewed: number;
  collectiveDone: boolean;
}
