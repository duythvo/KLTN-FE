import { describe, expect, it } from "vitest";
import { canAccessPath, moduleHome } from "@/lib/routeAccess";
import type { UserResponse } from "@/services/user.types";

const user = (...names: string[]) => ({ roles: names.map((name) => ({ name, description: "", permissions: [] })) }) as unknown as UserResponse;

describe("phân quyền trang (chỉ còn phân hệ Sáng kiến)", () => {
  it("trang chủ là /dashboard", () => {
    expect(moduleHome()).toBe("/dashboard");
  });

  it("vai trò vào đúng trang của mình", () => {
    expect(canAccessPath(user("ADMIN"), "/innovation-rounds")).toBe(true);
    expect(canAccessPath(user("GIANG_VIEN"), "/innovations")).toBe(true);
    expect(canAccessPath(user("QUAN_TRI_VIEN_KHOA"), "/faculty/councils")).toBe(true);
    expect(canAccessPath(user("GIANG_VIEN"), "/users")).toBe(false);
  });

  it("tài khoản không có vai trò Sáng kiến không vào được trang Sáng kiến", () => {
    expect(canAccessPath(user(), "/innovations")).toBe(false);
  });
});
