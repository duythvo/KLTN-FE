import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Nhớ trang danh sách người dùng vừa rời để vào chi tiết sáng kiến (/innovations/:id):
 * nút Quay lại, breadcrumb và mục menu đang sáng đều trỏ về đúng trang đó thay vì luôn là "Sáng kiến của tôi".
 */
const KEY = "nav_origin";
// unit-minutes là trang riêng (Biên bản họp đơn vị), không phải chi tiết sáng kiến
const DETAIL = /^\/innovations\/(?!(?:create|unit-minutes)$)[^/]+$/;

export type NavOrigin = { pathname: string; search: string };

export const isInnovationDetail = (pathname: string) => DETAIL.test(pathname);

export function getNavOrigin(): NavOrigin | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as NavOrigin) : null;
  } catch {
    return null;
  }
}

const LABELS: [string, string][] = [
  ["/innovations", "Sáng kiến của tôi"],
  ["/faculty/innovations", "Danh sách sáng kiến"],
  ["/admin/innovations", "Sáng kiến toàn trường"],
  ["/innovation-rounds/duplicate-scan", "Kho đối chiếu AI"],
  ["/council/scoring", "Hội đồng của tôi"],
  ["/councils", "Hội đồng"],
  ["/faculty/councils", "Hội đồng"],
  ["/faculty/schedule", "Giai đoạn khoa"],
  ["/faculty/signatures", "Ký văn bản"],
  ["/university/councils", "Hội đồng"],
  ["/dashboard", "Trang chủ"],
];

/** Nhãn breadcrumb cho trang nguồn; trang lạ thì "Quay lại". */
export function originLabel(origin: NavOrigin | null): string {
  if (!origin) return "Sáng kiến của tôi";
  const hit = LABELS.find(([p]) => origin.pathname === p || origin.pathname.startsWith(`${p}/`));
  return hit?.[1] ?? "Quay lại";
}

/** Vị trí dùng để tô sáng menu: ở trang chi tiết sáng kiến thì dùng trang nguồn. */
export function useNavLocation(): NavOrigin {
  const location = useLocation();
  const detail = isInnovationDetail(location.pathname);
  useEffect(() => {
    if (!detail && location.pathname !== "/innovations/create") sessionStorage.setItem(KEY, JSON.stringify({ pathname: location.pathname, search: location.search }));
  }, [detail, location.pathname, location.search]);
  if (detail) {
    const origin = getNavOrigin();
    if (origin) return origin;
  }
  return { pathname: location.pathname, search: location.search };
}
