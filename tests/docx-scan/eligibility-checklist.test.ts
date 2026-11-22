import { describe, expect, it } from "vitest";
import { buildEligibilityChecklist } from "@/features/evaluation/eligibilityChecklist";

const ldtt = (failed: string[] = [], pending: string[] = [], metrics: Record<string, unknown> = {}) => ({
  awardTitle: "TITLE_LDTT_CN",
  eligible: failed.length === 0 && pending.length === 0,
  failedReasons: failed,
  pendingReasons: pending,
  metrics: { achievedMonths: 9, requiredMonthsA: 11, missingMonths: 2, ...metrics },
});

const row = (titles: ReturnType<typeof buildEligibilityChecklist>, title: string, key: string) =>
  titles!.find((t) => t.key === title)!.rows.find((r) => r.key === key)!;

describe("buildEligibilityChecklist", () => {
  it("returns null when backend has not evaluated", () => {
    expect(buildEligibilityChecklist({ ldtt: null, hasInnovation: false })).toBeNull();
  });

  it("marks missing months as pending and fixable", () => {
    const t = buildEligibilityChecklist({
      ldtt: ldtt([], ["Còn 2 tháng chưa có kết quả bình xét (đã đạt 9/11 tháng loại A)"]),
      selfRating: "HOAN_THANH_TOT_NHIEM_VU",
      hasInnovation: false,
    });
    const months = row(t, "LDTT", "monthsA");
    expect(months.state).toBe("pending");
    expect(months.value).toBe("9/11");
    expect(months.fixable).toBe(true);
    expect(t![0].state).toBe("pending");
  });

  it("uses the live self rating instead of the saved one", () => {
    const t = buildEligibilityChecklist({
      ldtt: ldtt(['Mức xếp loại năm học dưới "Hoàn thành tốt nhiệm vụ" (CV 882 tr.4)']),
      selfRating: "HOAN_THANH_TOT_NHIEM_VU",
      hasInnovation: false,
    });
    expect(row(t, "LDTT", "rating").state).toBe("ok");
    expect(t![0].rows.some((r) => r.key.startsWith("extra"))).toBe(false);
  });

  it("flags discipline as not fixable and keeps unknown reasons", () => {
    const t = buildEligibilityChecklist({
      ldtt: ldtt(["Bị kỷ luật từ hình thức khiển trách trở lên trong năm học (REPRIMAND) (CV 882 tr.5)", "Lý do mới"]),
      selfRating: "HOAN_THANH_TOT_NHIEM_VU",
      hasInnovation: false,
    });
    expect(row(t, "LDTT", "discipline")).toMatchObject({ state: "fail", fixable: false });
    expect(t![0].rows.find((r) => r.label === "Lý do mới")?.state).toBe("fail");
  });

  it("CSTĐCS passes on innovation basis and skips reasons copied from LĐTT", () => {
    const pending = "Còn 2 tháng chưa có kết quả bình xét (đã đạt 9/11 tháng loại A)";
    const t = buildEligibilityChecklist({
      ldtt: ldtt([], [pending]),
      cstdcs: { ...ldtt([], [pending, "Còn 2 tháng chưa có kết quả bình xét (CSTĐCS yêu cầu tất cả các tháng đạt loại A)"]), awardTitle: "TITLE_CSTDCS" },
      selfRating: "HOAN_THANH_TOT_NHIEM_VU",
      hasInnovation: true,
    });
    expect(row(t, "CSTDCS", "basis").state).toBe("ok");
    expect(row(t, "CSTDCS", "allA").state).toBe("pending");
    expect(t![1].rows.some((r) => r.key.startsWith("extra"))).toBe(false);
  });
});
