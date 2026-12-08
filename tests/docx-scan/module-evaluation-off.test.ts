import { describe, expect, it } from "vitest";
import { canAccessPath, moduleHome } from "@/lib/routeAccess";
import { canUseEvaluation } from "@/lib/roleUtils";
import type { UserResponse } from "@/services/user.types";

const user = (...names: string[]) => ({ roles: names.map((name) => ({ name, description: "", permissions: [] })) }) as unknown as UserResponse;

// Phân hệ Đánh giá & Thi đua tạm ngưng (VITE_FEATURE_EVALUATION không bật)
describe("phân hệ Đánh giá tạm ngưng", () => {
  it("không ai vào được phân hệ Đánh giá, kể cả ADMIN", () => {
    for (const u of [user("ADMIN"), user("GIANG_VIEN"), user("QUAN_TRI_VIEN_KHOA"), user("ADMIN_TCHC")]) {
      expect(canUseEvaluation(u)).toBe(false);
      for (const p of ["/evaluation/dashboard", "/unit/quality-evaluation", "/admin/evaluation-periods", "/admin/monthly-ratings"])
        expect(canAccessPath(u, p)).toBe(false);
      expect(moduleHome(u)).toBe("/dashboard");
    }
  });

  it("phân hệ Sáng kiến vẫn như cũ", () => {
    expect(canAccessPath(user("ADMIN"), "/innovation-rounds")).toBe(true);
    expect(canAccessPath(user("GIANG_VIEN"), "/innovations")).toBe(true);
    expect(canAccessPath(user("QUAN_TRI_VIEN_KHOA"), "/faculty/councils")).toBe(true);
    expect(canAccessPath(user("GIANG_VIEN"), "/users")).toBe(false);
  });
});
