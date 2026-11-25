import { saveAs } from "file-saver";
import { apiClient } from "@/lib/axios";
import type { AnnualEvaluationRating, EmulationNominationDto } from "@/services/evaluation.types";
import { decisionText, type HistoryItem } from "@/features/evaluation/history";

/**
 * Dữ liệu điền hồ sơ thi đua đơn vị theo CV 882 tr.11 (PHASE-10 WP5): Mẫu 1 Tờ trình, Mẫu 2 Biên bản họp thi đua,
 * Mẫu 3 Bảng tổng hợp (xlsx), Mẫu 4 / 5 Báo cáo thành tích tập thể. Mọi số liệu lấy từ hồ sơ do backend lập theo kết quả
 * họp; ô chưa có dữ liệu để trống — không điền giá trị mặc định.
 */
export interface UnitDossierExport {
  departmentName: string;
  academicYear: string;
  proposalNumber?: string;
  proposalDate?: string;
  unitTitleProposed?: string | null;
  unitRating?: AnnualEvaluationRating | null;
  meeting: {
    date?: string;
    location?: string;
    chairmanName?: string;
    chairmanPosition?: string;
    secretaryName?: string;
    secretaryPosition?: string;
    attendeeCount?: number | null;
    absentCount?: number | null;
    /** Giờ kết thúc họp "HH:mm". */
    endTime?: string;
    /** Số người nhất trí với kết quả bình xét (trên số người dự họp). */
    agreeCount?: number | null;
  };
  /** Công văn hướng dẫn của Trường (TC-HC nhập trên đợt) — Mẫu 1. */
  guidance?: { number?: string; date?: string };
  /** PHASE-14: chữ ký Profile (data URL) + họ tên in dưới chữ ký. */
  leaderName?: string;
  leaderSignature?: string;
  secretarySignature?: string;
  /** Danh sách đề cử do backend lập (EmulationDossierResponseDto.nominations). */
  nominations: EmulationNominationDto[];
  /** userId → "Nam" / "Nữ" (lấy từ Mẫu 6 nếu cán bộ đã khai); không có thì cột Phái để trống. */
  genderByUser?: Record<string, string>;
}

export const UNIT_TITLE_LABEL: Record<string, string> = {
  TITLE_LDTT_TT: "Tập thể Lao động tiên tiến",
  TITLE_LDXS_TT: "Tập thể Lao động xuất sắc",
};

const RATING_WORD: Partial<Record<AnnualEvaluationRating, string>> = {
  HOAN_THANH_XUAT_SAC_NHIEM_VU: "xuất sắc",
  HOAN_THANH_TOT_NHIEM_VU: "tốt",
};

const isTitle = (n: EmulationNominationDto, title: "TITLE_LDTT_CN" | "TITLE_CSTDCS") =>
  n.isRecommended && n.awardTitle?.toUpperCase().replace("Đ", "D") === title;

function dmy(iso?: string) {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime())
    ? { day: String(d.getDate()).padStart(2, "0"), month: String(d.getMonth() + 1).padStart(2, "0"), year: String(d.getFullYear()) }
    : { day: "", month: "", year: "" };
}

/** Số cá nhân theo danh hiệu cao nhất: người được đề nghị CSTĐCS không tính thêm vào LĐTT (2 người: 1 LĐTT + 1 CSTĐCS → 1 và 1). */
export function counts(nominations: EmulationNominationDto[]) {
  const who = (n: EmulationNominationDto) => n.userId ?? n.personalId ?? n.id ?? "";
  const cstdcs = new Set(nominations.filter(n => isTitle(n, "TITLE_CSTDCS")).map(who));
  return {
    ldttCount: new Set(nominations.filter(n => isTitle(n, "TITLE_LDTT_CN") && !cstdcs.has(who(n))).map(who)).size,
    cstdcsCount: cstdcs.size,
  };
}

/** Mẫu 1 — Tờ trình đề nghị khen thưởng. */
export function buildMau01(x: UnitDossierExport) {
  const sign = dmy(x.proposalDate);
  return {
    departmentName: x.departmentName,
    proposalNumber: x.proposalNumber ?? "",
    signDay: sign.day, signMonth: sign.month, signYear: sign.year,
    academicYear: x.academicYear,
    unitRatingWord: (x.unitRating && RATING_WORD[x.unitRating]) || "",
    unitTitle: (x.unitTitleProposed && UNIT_TITLE_LABEL[x.unitTitleProposed]) || "",
    ...counts(x.nominations),
    leaderSignature: x.leaderSignature ?? "",
    leaderName: x.leaderName ?? "",
    // chưa nhập công văn: giữ chỗ trống như mẫu gốc để ghi tay
    guidanceNumber: x.guidance?.number || "      /ĐHCN-TCHC",
    guidanceDay: dmy(x.guidance?.date).day || ".....",
    guidanceMonth: dmy(x.guidance?.date).month || ".....",
    guidanceYear: dmy(x.guidance?.date).year || "…..",
  };
}

/** "x/y người nhất trí đạt tỉ lệ z%": tỉ lệ = số nhất trí / số dự họp. */
export function agreement(agree?: number | null, attendees?: number | null) {
  if (agree == null || !attendees) return { agreeCount: "……", attendeeCount: "……", agreeRatio: "……" };
  return {
    agreeCount: String(agree), attendeeCount: String(attendees),
    agreeRatio: (agree / attendees * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 }),
  };
}

/** Mẫu 2 — Biên bản họp thi đua của đơn vị. */
export function buildMau02(x: UnitDossierExport) {
  const meet = dmy(x.meeting.date);
  const sign = meet; // ngày lập biên bản = ngày họp
  return {
    departmentName: x.departmentName,
    signDay: sign.day, signMonth: sign.month, signYear: sign.year,
    meetingDay: meet.day, meetingMonth: meet.month, meetingYear: meet.year,
    meetingLocation: x.meeting.location ?? "",
    academicYear: x.academicYear,
    attendeeText: x.meeting.attendeeCount != null ? `${x.meeting.attendeeCount} người` : "",
    absentText: x.meeting.absentCount != null ? `${x.meeting.absentCount} người` : "",
    chairmanName: x.meeting.chairmanName ?? "", chairmanPosition: x.meeting.chairmanPosition ?? "",
    secretaryName: x.meeting.secretaryName ?? "", secretaryPosition: x.meeting.secretaryPosition ?? "",
    unitTitle: (x.unitTitleProposed && UNIT_TITLE_LABEL[x.unitTitleProposed]) || "",
    ...counts(x.nominations),
    endHour: x.meeting.endTime?.split(":")[0] ?? "", endMinute: x.meeting.endTime?.split(":")[1] ?? "",
    secretarySignature: x.secretarySignature ?? "",
    leaderSignature: x.leaderSignature ?? "",
    ...agreement(x.meeting.agreeCount, x.meeting.attendeeCount),
  };
}

const vote = (n?: EmulationNominationDto) =>
  n && n.voteTotal ? `${n.voteCount ?? 0}/${n.voteTotal} (${n.votePercentage ?? 0}%)` : "";

/** Mẫu 3 — dữ liệu bảng tổng hợp đề nghị khen thưởng: mỗi người một dòng (server điền vào file Excel gốc). */
export function buildMau03Data(x: UnitDossierExport) {
  const people = new Map<string, { fullName: string; personalId: string; userId?: string; ldtt?: EmulationNominationDto; cstdcs?: EmulationNominationDto }>();
  for (const n of x.nominations) {
    if (n.nominationType === "COLLECTIVE" || !n.isRecommended) continue;
    const key = n.userId ?? n.personalId ?? n.userFullName ?? "";
    const p = people.get(key) ?? { fullName: n.userFullName ?? "", personalId: n.personalId ?? "", userId: n.userId };
    if (isTitle(n, "TITLE_LDTT_CN")) p.ldtt = n;
    if (isTitle(n, "TITLE_CSTDCS")) p.cstdcs = n;
    people.set(key, p);
  }
  const gender = (userId?: string) => {
    const g = (userId && x.genderByUser?.[userId]?.trim().toLowerCase()) || "";
    return g.startsWith("nam") || g === "ông" ? "Ông" : g.startsWith("nữ") || g === "bà" ? "Bà" : "";
  };
  return {
    departmentName: x.departmentName,
    academicYear: x.academicYear,
    unitTitleProposed: x.unitTitleProposed ?? null,
    signDate: x.proposalDate ?? null,
    leaderSignature: x.leaderSignature ?? null,
    leaderName: x.leaderName ?? null,
    people: [...people.values()].map((p) => ({
      personalId: p.personalId, fullName: p.fullName, gender: gender(p.userId), ldtt: !!p.ldtt, cstdcs: !!p.cstdcs,
      note: [p.ldtt && vote(p.ldtt) ? `LĐTT ${vote(p.ldtt)}` : "", p.cstdcs && vote(p.cstdcs) ? `CSTĐCS ${vote(p.cstdcs)}` : ""].filter(Boolean).join("; "),
    })),
  };
}

/** File Excel Mẫu 3 điền trên file gốc (giữ nguyên định dạng). */
export const mau03Bytes = async (x: UnitDossierExport) =>
  (await apiClient.post<Blob>("/api/ees/v1/form-templates/MAU_3/xlsx", buildMau03Data(x), { responseType: "blob", timeout: 60_000 })).data;
export const downloadMau03 = async (x: UnitDossierExport, fileName: string) => saveAs(await mau03Bytes(x), fileName);

/** Mẫu 4 / 5 — Báo cáo thành tích tập thể; nội dung do đơn vị nhập, lịch sử lấy từ lịch sử tập thể đã được TC-HC xác thực. */
type CollectiveReport = Partial<Record<"address" | "phone" | "website" | "establishmentHistory" | "organizationOverview"
  | "functionsAndTasks" | "tasksResult" | "measuresAndCauses" | "partyPolicyCompliance" | "partyAndUnionActivities", string>>;

export function buildMau0405(x: UnitDossierExport, report: CollectiveReport, unitHistory: HistoryItem[],
                             leader: { name?: string; signature?: string }) {
  const verified = unitHistory.filter(h => h.status === "VERIFIED");
  const sign = dmy(x.proposalDate);
  return {
    signDay: sign.day, signMonth: sign.month, signYear: sign.year,
    departmentName: x.departmentName,
    address: report.address ?? "", phone: report.phone ?? "", website: report.website ?? "",
    establishmentHistory: report.establishmentHistory ?? "",
    organizationOverview: report.organizationOverview ?? "",
    functionsAndTasks: report.functionsAndTasks ?? "",
    tasksResult: report.tasksResult ?? "",
    measuresAndCauses: report.measuresAndCauses ?? "",
    partyPolicyCompliance: report.partyPolicyCompliance ?? "",
    partyAndUnionActivities: report.partyAndUnionActivities ?? "",
    emulationHistory: verified.filter(h => h.kind === "TITLE")
      .map(h => ({ year: h.academicYear, title: h.content, decisionInfo: decisionText(h) })),
    awardHistory: verified.filter(h => h.kind === "AWARD")
      .map(h => ({ year: h.academicYear, awardForm: h.content, decisionInfo: decisionText(h) })),
    unitLeaderSignature: leader.signature ?? "", signatureImage: leader.signature ?? "",
    unitLeaderName: leader.name ?? "",
  };
}
