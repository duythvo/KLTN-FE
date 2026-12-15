/**
 * Page names (UI_RULES §12): the sidebar label, the breadcrumb and the page title are the same text, so a user
 * who clicks "Sáng kiến khoa" lands on a page called "Sáng kiến khoa". Sentence case; "Khoa"/"Trường" stay
 * capitalised when they name a level.
 */
export const NAV_GROUP = {
  personal: "Sáng kiến cá nhân",
  council: "Hội đồng sáng kiến",
  faculty: "Quản trị cấp Khoa",
  school: "Quản trị cấp Trường",
  rounds: "Quản lý đợt sáng kiến",
  system: "Quản trị hệ thống",
  account: "Tài khoản cá nhân",
} as const;

type GroupKey = keyof typeof NAV_GROUP;

export const PAGES = {
  dashboard: { group: "personal", title: "Trang chủ" },
  myInnovations: { group: "personal", title: "Sáng kiến của tôi", href: "/innovations" },
  createInnovation: { group: "personal", title: "Tạo sáng kiến" },
  councilScoring: { group: "council", title: "Hội đồng của tôi", href: "/council/scoring" },
  councilEvaluations: { group: "council", title: "Kết quả đánh giá" },
  facultyInnovations: { group: "faculty", title: "Sáng kiến khoa" },
  unitMinutes: { group: "faculty", title: "Biên bản họp đơn vị", href: "/innovations/unit-minutes" },
  facultySchedule: { group: "faculty", title: "Giai đoạn khoa" },
  facultySignatures: { group: "faculty", title: "Ký văn bản" },
  facultyCouncils: { group: "faculty", title: "Hội đồng Khoa", href: "/faculty/councils" },
  allInnovations: { group: "school", title: "Sáng kiến toàn trường" },
  universityCouncils: { group: "school", title: "Hội đồng Trường", href: "/university/councils" },
  councils: { group: "council", title: "Hội đồng Khoa và Trường", href: "/councils" },
  councilPlan: { group: "council", title: "Thành lập hội đồng" },
  roundsOverview: { group: "rounds", title: "Tổng quan" },
  roundsList: { group: "rounds", title: "Danh sách đợt" },
  roundsCreate: { group: "rounds", title: "Tạo đợt mới" },
  roundsTemplates: { group: "rounds", title: "Cấu hình biểu mẫu" },
  duplicateScan: { group: "rounds", title: "Kho đối chiếu AI" },
  scoringRules: { group: "rounds", title: "Quyết định & thang điểm" },
  recognition: { group: "rounds", title: "Công bố sáng kiến" },
  templatesV3: { group: "rounds", title: "Biểu mẫu Word" },
  users: { group: "system", title: "Quản lý người dùng" },
  departments: { group: "system", title: "Quản lý đơn vị" },
  backup: { group: "system", title: "Sao lưu và nhật ký" },
  profile: { group: "account", title: "Hồ sơ cá nhân" },
  changePassword: { group: "account", title: "Đổi mật khẩu" },
} as const satisfies Record<string, { group: GroupKey; title: string; href?: string }>;

export type PageKey = keyof typeof PAGES;

export const pageTitle = (key: PageKey): string => PAGES[key].title;

/** Breadcrumbs "<nhóm menu> › <trang>" (+ extra crumbs for a child page such as a detail view). */
export function pageCrumbs(key: PageKey, ...extra: { label: string; href?: string }[]) {
  const page: { group: GroupKey; title: string; href?: string } = PAGES[key];
  return [
    { label: NAV_GROUP[page.group] },
    extra.length ? { label: page.title, href: page.href } : { label: page.title },
    ...extra,
  ];
}

/** Props for <PageHeader>: title + breadcrumbs of a top-level page. */
export const pageHeading = (key: PageKey) => ({ title: pageTitle(key), breadcrumbs: pageCrumbs(key) });
