import { useEffect } from "react";
import { pageTitle } from "@/constants/navigation";
import { useLocation } from "react-router-dom";

/**
 * Nhớ trang danh sách người dùng vừa rời để vào chi tiết sáng kiến (/innovations/:id):
 * nút Quay lại, breadcrumb và mục menu đang sáng đều trỏ về đúng trang đó thay vì luôn là "Sáng kiến của tôi".
 */
const KEY = "nav_origin";
// unit-minutes là trang riêng (Biên bản họp đơn vị), không phải chi tiết sáng kiến
const DETAIL = /^\/innovations\/(?!(?:create|unit-minutes)$)[^/]+$/;

/** Trang gốc đã mở trang chi tiết. */
export type NavOrigin = { pathname: string; search: string };

/** Đường dẫn có phải trang chi tiết sáng kiến. */
export const isInnovationDetail = (pathname: string) => DETAIL.test(pathname);

/** Trang gốc đã mở trang chi tiết (để nút quay lại về đúng chỗ). */
export function getNavOrigin(): NavOrigin | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as NavOrigin) : null;
  } catch {
    return null;
  }
}

const LABELS: [string, string][] = [
  ["/innovations", pageTitle("myInnovations")],
  ["/faculty/innovations", pageTitle("facultyInnovations")],
  ["/admin/innovations", pageTitle("allInnovations")],
  ["/innovation-rounds/duplicate-scan", pageTitle("duplicateScan")],
  ["/council/scoring", pageTitle("councilScoring")],
  ["/councils", pageTitle("councils")],
  ["/faculty/councils", pageTitle("facultyCouncils")],
  ["/faculty/schedule", pageTitle("facultySchedule")],
  ["/faculty/signatures", pageTitle("facultySignatures")],
  ["/university/councils", pageTitle("universityCouncils")],
  ["/dashboard", pageTitle("dashboard")],
];

/** Nhãn breadcrumb cho trang nguồn; trang lạ thì "Quay lại". */
export function originLabel(origin: NavOrigin | null): string {
  if (!origin) return pageTitle("myInnovations");
  const hit = LABELS.find(([p]) => origin.pathname === p || origin.pathname.startsWith(`${p}/`));
  return hit?.[1] ?? "Quay lại";
}

/** Vị trí dùng để tô sáng menu: ở trang chi tiết sáng kiến thì dùng trang nguồn. */
export function useNavLocation(): NavOrigin {
  const location = useLocation();
  const detail = isInnovationDetail(location.pathname);
  useEffect(() => {
    if (!detail && location.pathname !== "/innovations/create")
      sessionStorage.setItem(KEY, JSON.stringify({ pathname: location.pathname, search: location.search }));
  }, [detail, location.pathname, location.search]);
  if (detail) {
    const origin = getNavOrigin();
    if (origin) return origin;
  }
  return { pathname: location.pathname, search: location.search };
}
