import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Vote,
  Medal,
  Lightbulb,
  PlusCircle,
  ClipboardCheck,
  Award,
  FileSpreadsheet,
  FileText,
  UserCheck,
  ShieldCheck,
  Gavel,
  ListOrdered,
  BarChart3,
  Files,
  CalendarRange,
  Landmark,
  Users,
  Building2,
  Database,
  UserCircle,
  KeyRound,
  ChevronDown,
  HelpCircle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import iuhLogo from "@/assets/1. Logo chính thức/Logo chính thức.png";
import iuhLogoMini from "@/assets/2. Logo rút gọn/Logo rút gọn.png";
import { useAuth } from "@/context/AuthContext";
import {
  canCreateInnovation,
  canScore,
  isAdmin,
  isDeptAdmin,
  isDeptHead,
  isUniversityAdmin,
  isCouncilMember,
  isStaff,
  getRoleLabel,
} from "@/lib/roleUtils";

// ─── Navigation config ────────────────────────────────────────────────────────

interface NavSubItem {
  label: string;
  to: string;
  icon?: React.ComponentType<{ className?: string }>;
  isMatch?: (pathname: string, search: string) => boolean;
}

interface NavItem {
  label: string;
  to?: string;
  icon: React.ComponentType<{ className?: string }>;
  show?: boolean;
  isMatch?: (pathname: string) => boolean;
  children?: NavSubItem[];
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

// ─── Component Props ──────────────────────────────────────────────────────────

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
  isDesktopCollapsed?: boolean;
  onToggleDesktop?: () => void;
}

// ─── Nav Item Link ────────────────────────────────────────────────────────────

function NavItemLink({
  label,
  to,
  icon: Icon,
  isMatch,
  onItemClick,
  isCollapsed = false,
}: NavItem & { onItemClick?: () => void; isCollapsed?: boolean }) {
  const location = useLocation();
  const active = isMatch ? isMatch(location.pathname) : location.pathname === to;

  if (isCollapsed) {
    return (
      <div className="group relative flex justify-center py-1 select-none">
        <NavLink
          to={to!}
          id={`nav-${to?.replace(/\//g, "-").replace(/^-/, "")}`}
          onClick={onItemClick}
          className={cn(
            "relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150",
            active
              ? "bg-[#21409A]/10 text-[#21409A] ring-1 ring-[#21409A]/30 shadow-xs font-semibold"
              : "text-slate-400 hover:bg-slate-100 hover:text-[#21409A]"
          )}
        >
          {active && (
            <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#21409A]" />
          )}
          <Icon
            className={cn(
              "h-5 w-5 shrink-0 transition-colors duration-150",
              active ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]"
            )}
          />
        </NavLink>

        {/* Floating Tooltip: smooth fade & subtle translate, no jank */}
        <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-150 ease-out rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white shadow-md whitespace-nowrap select-none">
          <span className="absolute -left-1 top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
          {label}
        </div>
      </div>
    );
  }

  return (
    <NavLink
      to={to!}
      id={`nav-${to?.replace(/\//g, "-").replace(/^-/, "")}`}
      onClick={onItemClick}
      className={({ isActive }) => {
        const isCurrentActive = isMatch ? isMatch(window.location.pathname) : isActive;
        return cn(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium overflow-hidden whitespace-nowrap select-none",
          "transition-colors duration-150 ease-out",
          isCurrentActive
            ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
            : "text-slate-600 hover:bg-slate-100 hover:text-[#21409A]"
        );
      }}
    >
      {({ isActive }) => {
        const isCurrentActive = isMatch ? isMatch(window.location.pathname) : isActive;
        return (
          <>
            {isCurrentActive && (
              <span className="absolute left-0 top-1/2 h-2/3 w-1 -translate-y-1/2 rounded-r-full bg-[#21409A]" />
            )}
            <Icon
              className={cn(
                "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                isCurrentActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]"
              )}
            />
            <span className="flex-1 truncate whitespace-nowrap">{label}</span>
          </>
        );
      }}
    </NavLink>
  );
}

// ─── Nav Dropdown Item ────────────────────────────────────────────────────────

function NavDropdownItem({
  label,
  icon: Icon,
  children,
  onItemClick,
  isCollapsed = false,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children: NavSubItem[];
  onItemClick?: () => void;
  isCollapsed?: boolean;
}) {
  const location = useLocation();

  // Check if any child item is active
  const isAnyChildActive = children.some((c) =>
    c.isMatch
      ? c.isMatch(location.pathname, location.search)
      : location.pathname + location.search === c.to
  );

  const [isOpen, setIsOpen] = useState(isAnyChildActive);

  // Auto-expand when child route is accessed in expanded mode
  useEffect(() => {
    if (isAnyChildActive) {
      setIsOpen(true);
    }
  }, [isAnyChildActive]);

  const firstChild = children[0];

  // Collapsed Mode with Floating Popover & Direct Navigation to First Child
  if (isCollapsed) {
    return (
      <div className="group relative flex justify-center py-1 select-none">
        {firstChild ? (
          <NavLink
            to={firstChild.to}
            id={`nav-${firstChild.to.replace(/\//g, "-").replace(/^-/, "")}`}
            onClick={onItemClick}
            aria-label={label}
            title={`${label} (${firstChild.label})`}
            className={cn(
              "relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150 cursor-pointer",
              isAnyChildActive
                ? "bg-[#21409A]/10 text-[#21409A] ring-1 ring-[#21409A]/30 shadow-xs font-semibold"
                : "text-slate-400 hover:bg-slate-100 hover:text-[#21409A]"
            )}
          >
            {isAnyChildActive && (
              <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#21409A]" />
            )}
            <Icon
              className={cn(
                "h-5 w-5 shrink-0 transition-colors duration-150",
                isAnyChildActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]"
              )}
            />
          </NavLink>
        ) : (
          <button
            type="button"
            aria-label={label}
            className={cn(
              "relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150 cursor-pointer",
              isAnyChildActive
                ? "bg-[#21409A]/10 text-[#21409A] ring-1 ring-[#21409A]/30 shadow-xs font-semibold"
                : "text-slate-400 hover:bg-slate-100 hover:text-[#21409A]"
            )}
          >
            {isAnyChildActive && (
              <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#21409A]" />
            )}
            <Icon
              className={cn(
                "h-5 w-5 shrink-0 transition-colors duration-150",
                isAnyChildActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]"
              )}
            />
          </button>
        )}

        {/* Floating Submenu on hover: instant-open with smooth GPU slide & fade */}
        <div className="pointer-events-none opacity-0 -translate-x-1 group-hover:pointer-events-auto group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-150 ease-out absolute left-full top-0 ml-2 z-50 w-56 rounded-xl bg-white p-1.5 shadow-lg border border-slate-200 before:content-[''] before:absolute before:-left-3 before:top-0 before:w-3 before:h-full select-auto">
          <div className="px-2.5 py-1.5 border-b border-slate-100 text-xs font-bold text-slate-800 flex items-center gap-2">
            <Icon className="h-4 w-4 text-[#21409A] shrink-0" />
            <span className="truncate">{label}</span>
          </div>
          <div className="mt-1 space-y-0.5">
            {children.map((subItem) => {
              const SubIcon = subItem.icon;
              const active = subItem.isMatch
                ? subItem.isMatch(location.pathname, location.search)
                : location.pathname + location.search === subItem.to;

              return (
                <NavLink
                  key={subItem.to}
                  to={subItem.to}
                  onClick={onItemClick}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors duration-150",
                    active
                      ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  )}
                >
                  {active ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#21409A] shrink-0" />
                  ) : SubIcon ? (
                    <SubIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300 shrink-0" />
                  )}
                  <span className="truncate">{subItem.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Expanded Accordion Mode: instant, smooth max-height animation without CPU thrashing
  return (
    <div className="space-y-1 select-none">
      {/* Dropdown Parent Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          "group relative flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap overflow-hidden transition-colors duration-150 ease-out cursor-pointer",
          isAnyChildActive
            ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
            : "text-slate-600 hover:bg-slate-100 hover:text-[#21409A]"
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          {isAnyChildActive && (
            <span className="absolute left-0 top-1/2 h-2/3 w-1 -translate-y-1/2 rounded-r-full bg-[#21409A]" />
          )}
          <Icon
            className={cn(
              "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
              isAnyChildActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]"
            )}
          />
          <span className="truncate whitespace-nowrap">{label}</span>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ease-out group-hover:text-[#21409A]",
            isOpen && "rotate-180 text-[#21409A]"
          )}
        />
      </button>

      {/* Submenu Children: Fast & Butter-Smooth max-height transition (zero CPU stutter) */}
      <div
        className={cn(
          "overflow-hidden transition-[max-height,opacity] duration-200 ease-out",
          isOpen ? "max-h-64 opacity-100" : "max-h-0 opacity-0 pointer-events-none"
        )}
      >
        <div className="relative ml-4 pl-3.5 space-y-0.5 border-l-2 border-blue-100/80 py-1 my-0.5">
          {children.map((subItem) => {
            const SubIcon = subItem.icon;
            const active = subItem.isMatch
              ? subItem.isMatch(location.pathname, location.search)
              : location.pathname + location.search === subItem.to;

            return (
              <NavLink
                key={subItem.to}
                to={subItem.to}
                onClick={onItemClick}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap overflow-hidden transition-colors duration-150",
                  active
                    ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                {active && (
                  <span className="absolute -left-[18px] top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#21409A] ring-2 ring-white" />
                )}
                {SubIcon && (
                  <SubIcon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-colors duration-150",
                      active ? "text-[#21409A]" : "text-slate-400 group-hover:text-slate-700"
                    )}
                  />
                )}
                <span className="truncate whitespace-nowrap">{subItem.label}</span>
              </NavLink>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Main Sidebar Component ───────────────────────────────────────────────────

export function Sidebar({
  isOpen = true,
  onClose,
  className,
  isDesktopCollapsed = false,
  onToggleDesktop,
}: SidebarProps) {
  const { user } = useAuth();

  // Role-aware display name
  const roleNames = user?.roles?.map((r) => getRoleLabel(r.name)).slice(0, 1).join("") ?? "";

  // Check if current user is Super Admin / Full Role / System Admin
  const isSuperUser = isAdmin(user) || user?.roles?.some(r => r.name === "ADMIN" || r.name === "QUAN_TRI_VIEN_HE_THONG");
  const isFacultyAdminUser = isDeptAdmin(user) || isDeptHead(user) || isSuperUser;
  const isUniversityAdminUser = isUniversityAdmin(user) || isSuperUser;
  const isCouncilMemberUser = canScore(user) || isCouncilMember(user) || isSuperUser;
  const isStaffUser = canCreateInnovation(user) || isStaff(user) || isSuperUser;
  const isSystemAdminUser = isAdmin(user) || isSuperUser;
  const isFacultySecretaryUser = isFacultyAdminUser || user?.roles?.some(r => r.name === "THU_KY" || r.name === "QUAN_TRI_VIEN_KHOA");
  const isPartyCellReviewer = isSuperUser || user?.roles?.some(r => r.name === "BI_THU_CHI_BO" || r.name === "CHI_UY_VIEN" || r.name === "TRUONG_KHOA" || r.name === "ADMIN");

  // Build nav groups based on user roles (Additive RBAC)
  const navGroups: NavGroup[] = [
    // 1. Giảng viên: Trang chủ để xem thống kê, Sáng kiến của tôi, Tạo sáng kiến
    {
      label: "Giảng viên",
      items: [
        {
          label: "Trang chủ",
          to: "/dashboard",
          icon: LayoutDashboard,
          show: isStaffUser || isSuperUser,
          isMatch: (p: string) => p === "/dashboard",
        },
        {
          label: "Sáng kiến của tôi",
          to: "/innovations",
          icon: Lightbulb,
          show: isStaffUser,
          isMatch: (p: string) => p === "/innovations" || (p.startsWith("/innovations/") && p !== "/innovations/create"),
        },
        {
          label: "Tạo sáng kiến",
          to: "/innovations/create",
          icon: PlusCircle,
          show: isStaffUser,
          isMatch: (p: string) => p === "/innovations/create",
        },
      ].filter((i) => i.show),
    },
    // 2. Thành viên hội đồng khoa: Chấm điểm & nhận xét, Kết quả đánh giá
    {
      label: "Thành viên Hội đồng Khoa",
      items: [
        {
          label: "Chấm điểm & nhận xét",
          to: "/council/scoring",
          icon: ClipboardCheck,
          show: isCouncilMemberUser,
          isMatch: (p: string) => p === "/council/scoring" || (p.startsWith("/councils/") && !p.startsWith("/faculty/") && !p.startsWith("/university/")),
        },
        {
          label: "Kết quả đánh giá",
          to: "/council/evaluations",
          icon: Award,
          show: isCouncilMemberUser,
          isMatch: (p: string) => p === "/council/evaluations",
        },
      ].filter((i) => i.show),
    },
    // 3. Quản trị viên khoa: Danh sách sáng kiến, Quản lý hội đồng Khoa (Danh sách, Thành lập, Kết quả)
    {
      label: "Quản trị viên Khoa",
      items: [
        {
          label: "Danh sách sáng kiến",
          to: "/faculty/innovations",
          icon: FileSpreadsheet,
          show: isFacultyAdminUser,
          isMatch: (p: string) => p === "/faculty/innovations",
        },
        {
          label: "Hội đồng Khoa",
          icon: Gavel,
          show: isFacultyAdminUser,
          children: [
            {
              label: "Danh sách hội đồng",
              to: "/faculty/councils",
              icon: ListOrdered,
              isMatch: (p: string, s: string) =>
                p === "/faculty/councils" && (!s || (!s.includes("action=create") && !s.includes("tab=results"))),
            },
            {
              label: "Thành lập hội đồng",
              to: "/faculty/councils?action=create",
              icon: PlusCircle,
              isMatch: (p: string, s: string) =>
                p === "/faculty/councils" && s.includes("action=create"),
            },
            {
              label: "Kết quả hội đồng",
              to: "/faculty/councils?tab=results",
              icon: BarChart3,
              isMatch: (p: string, s: string) =>
                p === "/faculty/councils" && s.includes("tab=results"),
            },
          ],
        },
      ].filter((i) => i.show),
    },
    // 4. Quản trị viên QLKH & HTQT: Danh sách sáng kiến, Quản lý đợt sáng kiến, Hội đồng Trường
    {
      label: "Quản trị viên QLKH & HTQT",
      items: [
        {
          label: "Danh sách sáng kiến",
          to: "/admin/innovations",
          icon: Files,
          show: isUniversityAdminUser,
          isMatch: (p: string) => p === "/admin/innovations",
        },
        {
          label: "Quản lý đợt sáng kiến",
          icon: CalendarRange,
          show: isUniversityAdminUser,
          children: [
            {
              label: "Tổng quan",
              to: "/innovation-rounds?tab=overview",
              icon: BarChart3,
              isMatch: (p: string, s: string) =>
                (p === "/innovation-rounds" || p === "/innovation-rounds/overview") &&
                (!s || s.includes("tab=overview") || (!s.includes("tab=list") && !s.includes("tab=create") && !s.includes("tab=templates"))),
            },
            {
              label: "Danh sách đợt sáng kiến",
              to: "/innovation-rounds?tab=list",
              icon: ListOrdered,
              isMatch: (p: string, s: string) =>
                p === "/innovation-rounds/list" || (p === "/innovation-rounds" && s.includes("tab=list")),
            },
            {
              label: "Tạo đợt mới",
              to: "/innovation-rounds?tab=create",
              icon: PlusCircle,
              isMatch: (p: string, s: string) =>
                p === "/innovation-rounds/create" || (p === "/innovation-rounds" && s.includes("tab=create")),
            },
            {
              label: "Cấu hình biểu mẫu",
              to: "/innovation-rounds?tab=templates",
              icon: FileSpreadsheet,
              isMatch: (p: string, s: string) =>
                p === "/innovation-rounds/templates" || (p === "/innovation-rounds" && s.includes("tab=templates")) || p.startsWith("/templates"),
            },
          ],
        },
        {
          label: "Hội đồng Trường",
          icon: Landmark,
          show: isUniversityAdminUser,
          children: [
            {
              label: "Danh sách hội đồng",
              to: "/university/councils",
              icon: ListOrdered,
              isMatch: (p: string, s: string) =>
                p === "/university/councils" && (!s || (!s.includes("action=create") && !s.includes("tab=results"))),
            },
            {
              label: "Thành lập hội đồng",
              to: "/university/councils?action=create",
              icon: PlusCircle,
              isMatch: (p: string, s: string) =>
                p === "/university/councils" && s.includes("action=create"),
            },
            {
              label: "Kết quả hội đồng",
              to: "/university/councils?tab=results",
              icon: BarChart3,
              isMatch: (p: string, s: string) =>
                p === "/university/councils" && s.includes("tab=results"),
            },
          ],
        },
      ].filter((i) => i.show),
    },
    // 5. Thi đua - Khen thưởng (IUH-EES)
    {
      label: "Thi đua - Khen thưởng (EES)",
      items: [
        {
          label: "Kê khai đánh giá (Mẫu 01/02)",
          to: "/evaluation/my-dossier",
          icon: FileText,
          show: isStaffUser || isSuperUser,
          isMatch: (p: string) => p === "/evaluation/my-dossier",
        },
        {
          label: "Bổ sung lý lịch (Mẫu 09/10)",
          to: "/evaluation/cv-supplement",
          icon: UserCheck,
          show: isStaffUser || isSuperUser,
          isMatch: (p: string) => p === "/evaluation/cv-supplement",
        },
        {
          label: "Điều kiện thi đua của tôi",
          to: "/evaluation/my-eligibility",
          icon: Award,
          show: isStaffUser || isSuperUser,
          isMatch: (p: string) => p === "/evaluation/my-eligibility",
        },
        {
          label: "Duyệt hồ sơ đơn vị (Mẫu 01/02)",
          to: "/unit/staff-evaluations",
          icon: Users,
          show: isFacultyAdminUser || isFacultySecretaryUser || isSuperUser,
          isMatch: (p: string) => p === "/unit/staff-evaluations" || p === "/unit/dossier" || p === "/unit/dossiers",
        },
        {
          label: "Nhập hộ đơn vị (Mẫu 01/02)",
          to: "/unit/proxy-evaluation",
          icon: UserCheck,
          show: isFacultyAdminUser || isFacultySecretaryUser || isSuperUser,
          isMatch: (p: string) => p === "/unit/proxy-evaluation",
        },
        {
          label: "Nhận xét Chi bộ Đảng",
          to: "/party/evaluation-reviews",
          icon: ShieldCheck,
          show: isPartyCellReviewer || isSuperUser,
          isMatch: (p: string) => p === "/party/evaluation-reviews",
        },
        {
          label: "Đánh giá đơn vị (Mẫu 06-08)",
          to: "/unit/quality-evaluation",
          icon: Building2,
          show: isFacultyAdminUser || isFacultySecretaryUser || isSuperUser,
          isMatch: (p: string) => p === "/unit/quality-evaluation",
        },
        {
          label: "Bình xét thi đua (Tờ trình 01)",
          to: "/unit/emulation-proposal",
          icon: Award,
          show: isFacultyAdminUser || isFacultySecretaryUser || isSuperUser,
          isMatch: (p: string) => p === "/unit/emulation-proposal",
        },
        {
          label: "Quản lý đợt thi đua",
          to: "/admin/evaluation-periods",
          icon: CalendarRange,
          show: isUniversityAdminUser || isSystemAdminUser || isSuperUser,
          isMatch: (p: string) => p === "/admin/evaluation-periods",
        },
        {
          label: "Nạp điểm tháng (Excel)",
          to: "/admin/monthly-ratings",
          icon: FileSpreadsheet,
          show: isUniversityAdminUser || isSystemAdminUser || isSuperUser,
          isMatch: (p: string) => p === "/admin/monthly-ratings",
        },
        {
          label: "Thẩm định HĐ TĐ-KT Trường",
          to: "/council/appraisal-dashboard",
          icon: Gavel,
          show: isUniversityAdminUser || isCouncilMemberUser || isSuperUser,
          isMatch: (p: string) => p === "/council/appraisal-dashboard",
        },
        {
          label: "Ban hành Quyết định khen thưởng",
          to: "/council/decision-issuance",
          icon: Award,
          show: isUniversityAdminUser || isSuperUser,
          isMatch: (p: string) => p === "/council/decision-issuance",
        },
        {
          label: "Bỏ phiếu kín CSTĐCS",
          to: "/council/voting-room",
          icon: Vote,
          show: isCouncilMemberUser || isUniversityAdminUser || isSuperUser,
          isMatch: (p: string) => p === "/council/voting-room",
        },
        {
          label: "Danh hiệu Cấp cao & Thâm niên",
          to: "/council/advanced-awards",
          icon: Medal,
          show: isCouncilMemberUser || isUniversityAdminUser || isSuperUser,
          isMatch: (p: string) => p === "/council/advanced-awards",
        },
      ].filter((i) => i.show),
    },
    // 6. Quản trị hệ thống: Quản lý người dùng, Quản lý đơn vị, Cấu hình hệ thống (Backup restore)
    {
      label: "Quản trị Hệ thống",
      items: [
        {
          label: "Quản lý người dùng",
          to: "/users",
          icon: Users,
          show: isSystemAdminUser,
          isMatch: (p: string) => p === "/users",
        },
        {
          label: "Quản lý đơn vị (Khoa)",
          to: "/departments",
          icon: Building2,
          show: isSystemAdminUser,
          isMatch: (p: string) => p === "/departments",
        },
        {
          label: "Cấu hình hệ thống (Backup)",
          to: "/system-backup",
          icon: Database,
          show: isSystemAdminUser,
          isMatch: (p: string) => p === "/system-backup",
        },
        {
          label: "Nhật ký kiểm toán",
          to: "/admin/audit-logs",
          icon: ShieldCheck,
          show: isSystemAdminUser || isUniversityAdminUser || isSuperUser,
          isMatch: (p: string) => p === "/admin/audit-logs" || p === "/audit-logs",
        },
      ].filter((i) => i.show),
    },
    // 6. Thông tin cá nhân
    {
      label: "Thông tin cá nhân",
      items: [
        {
          label: "Hồ sơ cá nhân",
          to: "/profile",
          icon: UserCircle,
          show: true,
          isMatch: (p: string) => p === "/profile",
        },
        {
          label: "Đổi mật khẩu",
          to: "/change-password",
          icon: KeyRound,
          show: true,
          isMatch: (p: string) => p === "/change-password",
        },
      ],
    },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm md:hidden animate-in fade-in duration-300"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        id="main-sidebar"
        aria-label="Navigation sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-30 flex flex-col",
          "bg-white border-r border-slate-200",
          "transition-[width,transform] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] will-change-[width,transform] transform-gpu",
          isOpen ? "translate-x-0 w-64" : "-translate-x-full w-64",
          "md:static md:translate-x-0 md:z-auto",
          isDesktopCollapsed
            ? "md:w-[72px] md:opacity-100"
            : "md:w-64 md:opacity-100",
          className
        )}
      >
        <div className="w-full h-full flex flex-col min-h-0 overflow-hidden">
          {/* Logo block */}
          <div
            className={cn(
              "flex items-center border-b border-slate-100 transition-all duration-200 shrink-0",
              isDesktopCollapsed ? "h-16 justify-center px-2" : "h-16 justify-between px-5"
            )}
          >
            {isDesktopCollapsed ? (
              <img
                src={iuhLogoMini}
                alt="IUH Emblem"
                className="h-9 w-9 object-contain shrink-0"
                title="Đại học Công nghiệp TP.HCM"
              />
            ) : (
              <img
                src={iuhLogo}
                alt="Industrial University of Ho Chi Minh City"
                className="h-10 w-auto object-contain"
              />
            )}

            {/* Mobile close button */}
            <button
              type="button"
              aria-label="Đóng menu"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Role indicator (only in expanded mode) */}
          {!isDesktopCollapsed && roleNames && (
            <div className="border-b border-slate-100 px-5 py-2.5 shrink-0 overflow-hidden">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#21409A]/10 px-2.5 py-1 text-xs font-medium text-[#21409A] max-w-full truncate whitespace-nowrap select-none">
                <span className="h-1.5 w-1.5 rounded-full bg-[#21409A] shrink-0" />
                <span className="truncate">{roleNames}</span>
              </span>
            </div>
          )}

          {/* Navigation items scrollable list - no native scrollbar to eliminate jank */}
          <nav className={cn(
            "flex flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden no-scrollbar py-3 scroll-smooth",
            isDesktopCollapsed ? "px-2" : "px-3"
          )}>
            {navGroups.map((group, gi) => (
              <div key={gi} className="space-y-1">
                {/* Group label or divider */}
                {group.label && (
                  isDesktopCollapsed ? (
                    gi > 0 && <div className="my-2 border-t border-slate-200/80 mx-2" />
                  ) : (
                    <p className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate whitespace-nowrap select-none">
                      {group.label}
                    </p>
                  )
                )}

                {/* Items in group */}
                {group.items.map((item) =>
                  item.children && item.children.length > 0 ? (
                    <NavDropdownItem
                      key={item.label}
                      label={item.label}
                      icon={item.icon}
                      children={item.children}
                      onItemClick={onClose}
                      isCollapsed={isDesktopCollapsed}
                    />
                  ) : (
                    <NavItemLink
                      key={(item.to || "") + item.label}
                      {...item}
                      onItemClick={onClose}
                      isCollapsed={isDesktopCollapsed}
                    />
                  )
                )}
              </div>
            ))}
          </nav>

          {/* Footer with Toggle & Help */}
          <div className="border-t border-slate-100 p-2 shrink-0">
            {/* Desktop Collapse / Expand Toggle Button */}
            {onToggleDesktop && (
              <button
                type="button"
                onClick={onToggleDesktop}
                aria-label={isDesktopCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
                title={isDesktopCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
                className={cn(
                  "hidden md:flex w-full items-center rounded-xl p-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-[#21409A] transition-colors cursor-pointer",
                  isDesktopCollapsed ? "justify-center" : "gap-3"
                )}
              >
                {/* {isDesktopCollapsed ? (
                  <ChevronsRight className="h-5 w-5 text-slate-500 hover:text-[#21409A] transition-colors" />
                ) : (
                  <>
                    <ChevronsLeft className="h-[18px] w-[18px] text-slate-400" />
                    <span>Thu gọn thanh bên</span>
                  </>
                )} */}
              </button>
            )}

            {/* Help link */}
            {!isDesktopCollapsed ? (
              <div className="pt-1">
                <button
                  type="button"
                  id="nav-help"
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-50 hover:text-[#21409A]"
                >
                  <HelpCircle className="h-[18px] w-[18px] shrink-0" />
                  <span>Hướng dẫn sử dụng</span>
                </button>
                <p className="mt-1 text-center text-[10px] text-slate-300">
                  © {new Date().getFullYear()} ĐH Công nghiệp TP.HCM
                </p>
              </div>
            ) : (
              <div className="flex justify-center pt-1 group relative">
                <button
                  type="button"
                  aria-label="Hướng dẫn sử dụng"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-[#21409A] transition-colors"
                >
                  <HelpCircle className="h-5 w-5" />
                </button>
                <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-150 ease-out rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white shadow-md whitespace-nowrap select-none">
                  <span className="absolute -left-1 top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
                  Hướng dẫn sử dụng
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
