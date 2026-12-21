import { canAccessPath } from "@/lib/routeAccess";
import { useMyCouncils } from "@/features/councils/hooks/useCouncils";
import iuhLogo from "@/assets/1. Logo chính thức/Logo chính thức.webp";
import iuhLogoMini from "@/assets/2. Logo rút gọn/Logo rút gọn.webp";
import { useAuth } from "@/context/AuthContext";
import { ScanSearch, FileCheck2, CalendarClock, PenLine, Settings2 } from "lucide-react";
import {
  canCreateCouncil,
  canCreateInnovation,
  getPrimaryRoleLabel,
  isAdmin,
  isDeptAdmin,
  canUseInnovation,
  isStaff,
  isUniversityAdmin,
} from "@/lib/roleUtils";
import { cn } from "@/lib/utils";
import { NAV_GROUP, pageTitle } from "@/constants/navigation";
import {
  Award,
  BarChart3,
  Building2,
  CalendarRange,
  ChevronDown,
  ClipboardCheck,
  Database,
  Files,
  FileSpreadsheet,
  FileText,
  Gavel,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  ListOrdered,
  PlusCircle,
  Users,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import { useNavLocation } from "@/lib/navOrigin";

// ─── Flyout (sidebar thu gọn) ─────────────────────────────────────────────────
// Menu con / tooltip khi thu gọn phải render ra body: nằm trong <nav overflow-y-auto> thì bị cắt mất, không thấy gì.

function useFlyout() {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const keep = () => window.clearTimeout(timer.current);
  return {
    anchor,
    show: (e: React.MouseEvent<HTMLElement>) => {
      keep();
      setAnchor(e.currentTarget.getBoundingClientRect());
    },
    hide: () => {
      keep();
      timer.current = window.setTimeout(() => setAnchor(null), 120);
    },
    close: () => {
      keep();
      setAnchor(null);
    },
    keep,
  };
}

/** Đặt sát mép phải mục được rê chuột; {@code center}: canh giữa theo chiều dọc (tooltip), không thì canh đỉnh và không tràn khỏi màn hình. */
function Flyout({
  anchor,
  center = false,
  onEnter,
  onLeave,
  className,
  children,
}: {
  anchor: DOMRect;
  center?: boolean;
  onEnter?: () => void;
  onLeave?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || center) return;
    el.style.top = `${Math.max(8, Math.min(anchor.top, window.innerHeight - el.offsetHeight - 8))}px`;
  }, [anchor, center]);
  return createPortal(
    <div
      ref={ref}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className={cn(
        "fixed z-[60] animate-in fade-in slide-in-from-left-1 duration-150",
        center && "-translate-y-1/2",
        className,
      )}
      style={{ left: anchor.right + 8, top: center ? anchor.top + anchor.height / 2 : anchor.top }}
    >
      {children}
    </div>,
    document.body,
  );
}

// ─── Cấu hình điều hướng ─────────────────────────────────────────────────────────────────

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
  /** số việc đang chờ; 0 / không có thì không hiện */
  badge?: number;
  isMatch?: (pathname: string) => boolean;
  children?: NavSubItem[];
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

// ─── Props của component ─────────────────────────────────────────────────────────────────

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
  isDesktopCollapsed?: boolean;
  onToggleDesktop?: () => void;
}

// ─── Mục điều hướng (link) ─────────────────────────────────────────────────────────

function NavItemLink({
  label,
  to,
  icon: Icon,
  isMatch,
  badge,
  onItemClick,
  isCollapsed = false,
}: NavItem & { onItemClick?: () => void; isCollapsed?: boolean }) {
  const location = useNavLocation();
  const active = isMatch ? isMatch(location.pathname) : location.pathname === to;
  const flyout = useFlyout();

  if (isCollapsed) {
    return (
      <div
        className="group relative flex justify-center py-1 select-none"
        onMouseEnter={flyout.show}
        onMouseLeave={flyout.close}
      >
        <NavLink
          to={to!}
          id={`nav-${to?.replace(/\//g, "-").replace(/^-/, "")}`}
          onClick={onItemClick}
          className={cn(
            "relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150",
            active
              ? "bg-[#21409A]/10 text-[#21409A] ring-1 ring-[#21409A]/30 shadow-xs font-semibold"
              : "text-slate-400 hover:bg-slate-100 hover:text-[#21409A]",
          )}
        >
          {active && <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#21409A]" />}
          <Icon
            className={cn(
              "h-5 w-5 shrink-0 transition-colors duration-150",
              active ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]",
            )}
          />
          {!!badge && (
            <span
              className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white"
              aria-label={`${badge} việc đang chờ`}
            />
          )}
        </NavLink>

        {flyout.anchor && (
          <Flyout
            anchor={flyout.anchor}
            center
            className="pointer-events-none rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white shadow-md whitespace-nowrap select-none"
          >
            <span className="absolute -left-1 top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
            {label}
          </Flyout>
        )}
      </div>
    );
  }

  return (
    <NavLink
      to={to!}
      id={`nav-${to?.replace(/\//g, "-").replace(/^-/, "")}`}
      onClick={onItemClick}
      className={({ isActive }) => {
        const isCurrentActive = isMatch ? isMatch(location.pathname) : isActive;
        return cn(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium overflow-hidden whitespace-nowrap select-none",
          "transition-colors duration-150 ease-out",
          isCurrentActive
            ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
            : "text-slate-600 hover:bg-slate-100 hover:text-[#21409A]",
        );
      }}
    >
      {({ isActive }) => {
        const isCurrentActive = isMatch ? isMatch(location.pathname) : isActive;
        return (
          <>
            {isCurrentActive && (
              <span className="absolute left-0 top-1/2 h-2/3 w-1 -translate-y-1/2 rounded-r-full bg-[#21409A]" />
            )}
            <Icon
              className={cn(
                "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                isCurrentActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]",
              )}
            />
            <span className="flex-1 truncate" title={label}>
              {label}
            </span>
            {!!badge && (
              <span
                className="ml-auto min-w-5 rounded-full bg-rose-500 px-1.5 text-center text-xs font-semibold leading-5 text-white"
                aria-label={`${badge} việc đang chờ`}
              >
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </>
        );
      }}
    </NavLink>
  );
}

// ─── Mục điều hướng dạng dropdown ──────────────────────────────────────────────────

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
  const location = useNavLocation();

  // Kiểm tra có mục con nào đang active không
  const isAnyChildActive = children.some((c) =>
    c.isMatch ? c.isMatch(location.pathname, location.search) : location.pathname + location.search === c.to,
  );

  const [isOpen, setIsOpen] = useState(isAnyChildActive);

  // Tự mở rộng khi vào route con ở chế độ mở rộng
  useEffect(() => {
    if (isAnyChildActive) {
      setIsOpen(true);
    }
  }, [isAnyChildActive]);

  const firstChild = children[0];
  const flyout = useFlyout();

  // Chế độ thu gọn: popover nổi & điều hướng thẳng tới mục con đầu tiên
  if (isCollapsed) {
    return (
      <div
        className="group relative flex justify-center py-1 select-none"
        onMouseEnter={flyout.show}
        onMouseLeave={flyout.hide}
      >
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
                : "text-slate-400 hover:bg-slate-100 hover:text-[#21409A]",
            )}
          >
            {isAnyChildActive && (
              <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#21409A]" />
            )}
            <Icon
              className={cn(
                "h-5 w-5 shrink-0 transition-colors duration-150",
                isAnyChildActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]",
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
                : "text-slate-400 hover:bg-slate-100 hover:text-[#21409A]",
            )}
          >
            {isAnyChildActive && (
              <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#21409A]" />
            )}
            <Icon
              className={cn(
                "h-5 w-5 shrink-0 transition-colors duration-150",
                isAnyChildActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]",
              )}
            />
          </button>
        )}

        {/* Menu con khi rê chuột: render ra body (không bị khung cuộn của sidebar cắt) */}
        {flyout.anchor && (
          <Flyout
            anchor={flyout.anchor}
            onEnter={flyout.keep}
            onLeave={flyout.hide}
            className="w-60 rounded-xl bg-white p-1.5 shadow-lg border border-slate-200 before:content-[''] before:absolute before:-left-3 before:top-0 before:w-3 before:h-full select-auto"
          >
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
                    onClick={() => {
                      flyout.close();
                      onItemClick?.();
                    }}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors duration-150",
                      active
                        ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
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
          </Flyout>
        )}
      </div>
    );
  }

  // Chế độ accordion mở rộng: hiệu ứng max-height mượt, không làm CPU quá tải
  return (
    <div className="space-y-1 select-none">
      {/* Dropdown Parent Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          "group relative flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium overflow-hidden transition-colors duration-150 ease-out cursor-pointer",
          isAnyChildActive
            ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
            : "text-slate-600 hover:bg-slate-100 hover:text-[#21409A]",
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          {isAnyChildActive && (
            <span className="absolute left-0 top-1/2 h-2/3 w-1 -translate-y-1/2 rounded-r-full bg-[#21409A]" />
          )}
          <Icon
            className={cn(
              "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
              isAnyChildActive ? "text-[#21409A]" : "text-slate-400 group-hover:text-[#21409A]",
            )}
          />
          <span className="truncate text-left" title={label}>
            {label}
          </span>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ease-out group-hover:text-[#21409A]",
            isOpen && "rotate-180 text-[#21409A]",
          )}
        />
      </button>

      {/* Menu con: grid 0fr → 1fr mở đúng chiều cao thật (nhãn dài xuống dòng vẫn không bị cắt / đè nhóm dưới) */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none",
        )}
      >
        <div className="min-h-0 overflow-hidden">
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
                    "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150",
                    active
                      ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  {active && (
                    <span className="absolute -left-[18px] top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#21409A] ring-2 ring-white" />
                  )}
                  {SubIcon && (
                    <SubIcon
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-colors duration-150",
                        active ? "text-[#21409A]" : "text-slate-400 group-hover:text-slate-700",
                      )}
                    />
                  )}
                  <span className="truncate" title={subItem.label}>
                    {subItem.label}
                  </span>
                </NavLink>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Component Sidebar chính ───────────────────────────────────────────────────────

/** Sidebar điều hướng theo vai trò (thu gọn / mở rộng). */
export function Sidebar({
  isOpen = true,
  onClose,
  className,
  isDesktopCollapsed = false,
  onToggleDesktop,
}: SidebarProps) {
  const { user } = useAuth();
  // Tên hiển thị theo vai trò
  const roleNames = getPrimaryRoleLabel(user);

  // Kiểm tra người dùng hiện tại có phải Super Admin / đủ vai trò / quản trị hệ thống
  const isSuperUser = isAdmin(user) || user?.roles?.some((r) => r.name === "ADMIN");
  const isFacultyAdminUser = isDeptAdmin(user) || isSuperUser;
  const isUniversityAdminUser = isUniversityAdmin(user) || isSuperUser;
  // Chủ tịch hội đồng là vai trò trong từng hội đồng (tạm thời) — vào hội đồng của mình qua "Hội đồng của tôi"
  const canCreateFacultyCouncil = canCreateCouncil(user, "KHOA");
  const canCreateSchoolCouncil = canCreateCouncil(user, "TRUONG");
  // Bất kỳ người dùng hệ thống nào cũng có thể được phân công làm thành viên hội đồng sáng kiến
  // chỉ người vào được phân hệ Sáng kiến (API /api/councils/** chặn vai trò chỉ thuộc Đánh giá → 403, vd TC-HC)
  const membership = useMyCouncils({ size: 1, enabled: !!user && canUseInnovation(user) });
  const isInnovationCouncilUser = membership.totalElements > 0;
  const isStaffUser = canCreateInnovation(user) || isStaff(user) || isSuperUser;
  const isSystemAdminUser = isAdmin(user) || isSuperUser;
  // Menu gọn (2026-12-15): mỗi nhóm ≤ 4 mục, việc liên quan gom vào mục con. Hồ sơ cá nhân / Đổi mật khẩu ở menu avatar trên header.
  const innovationGroups: NavGroup[] = [
    {
      label: NAV_GROUP.personal,
      items: [
        {
          label: pageTitle("dashboard"),
          to: "/dashboard",
          icon: LayoutDashboard,
          show: true,
          isMatch: (p: string) => p === "/dashboard",
        },
        {
          label: pageTitle("myInnovations"),
          to: "/innovations",
          icon: Lightbulb,
          show: isStaffUser,
          // gồm cả trang tạo sáng kiến (nút Tạo sáng kiến ở trang chủ và trang danh sách)
          isMatch: (p: string) =>
            p === "/innovations" || (p.startsWith("/innovations/") && !p.startsWith("/innovations/unit-minutes")),
        },
        {
          label: pageTitle("councilScoring"),
          to: "/council/scoring",
          icon: ClipboardCheck,
          show: isInnovationCouncilUser,
          isMatch: (p: string) => p === "/council/scoring" || (p.startsWith("/councils/") && p !== "/councils/plan"),
        },
        {
          label: pageTitle("councilEvaluations"),
          to: "/council/evaluations",
          icon: Award,
          show: isInnovationCouncilUser,
          isMatch: (p: string) => p === "/council/evaluations",
        },
      ].filter((i) => i.show),
    },
    {
      label: NAV_GROUP.faculty,
      items: [
        {
          label: pageTitle("facultyInnovations"),
          to: "/faculty/innovations",
          icon: FileSpreadsheet,
          show: isFacultyAdminUser,
          isMatch: (p: string) => p === "/faculty/innovations",
        },
        {
          label: pageTitle("facultySchedule"),
          to: "/faculty/schedule",
          icon: CalendarClock,
          show: isFacultyAdminUser,
          isMatch: (p: string) => p === "/faculty/schedule",
        },
        {
          label: "Văn bản khoa",
          icon: FileText,
          show: isFacultyAdminUser,
          children: [
            {
              label: pageTitle("facultySignatures"),
              to: "/faculty/signatures",
              icon: PenLine,
              isMatch: (p: string) => p === "/faculty/signatures",
            },
            {
              label: pageTitle("unitMinutes"),
              to: "/innovations/unit-minutes",
              icon: FileText,
              isMatch: (p: string) => p.startsWith("/innovations/unit-minutes"),
            },
          ],
        },
        {
          label: pageTitle("facultyCouncils"),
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
            ...(canCreateFacultyCouncil
              ? [
                  {
                    label: "Thành lập hội đồng",
                    to: "/councils/plan?level=KHOA",
                    icon: PlusCircle,
                    isMatch: (p: string, s: string) => p === "/councils/plan" && s.includes("level=KHOA"),
                  },
                ]
              : []),
            {
              label: "Kết quả hội đồng",
              to: "/faculty/councils?tab=results",
              icon: BarChart3,
              isMatch: (p: string, s: string) => p === "/faculty/councils" && s.includes("tab=results"),
            },
          ],
        },
      ].filter((i) => i.show),
    },
    {
      label: NAV_GROUP.school,
      items: [
        {
          label: "Hồ sơ toàn trường",
          icon: Files,
          show: isUniversityAdminUser,
          children: [
            {
              label: "Danh sách sáng kiến",
              to: "/admin/innovations",
              icon: Files,
              isMatch: (p: string) => p === "/admin/innovations",
            },
            ...(!isFacultyAdminUser
              ? [
                  {
                    label: pageTitle("unitMinutes"),
                    to: "/innovations/unit-minutes",
                    icon: FileText,
                    isMatch: (p: string) => p.startsWith("/innovations/unit-minutes"),
                  },
                ]
              : []),
            {
              label: pageTitle("recognition"),
              to: "/innovation-rounds/recognition",
              icon: FileCheck2,
              isMatch: (p: string) => p === "/innovation-rounds/recognition",
            },
          ],
        },
        {
          label: NAV_GROUP.rounds,
          icon: CalendarRange,
          show: isUniversityAdminUser,
          children: [
            {
              label: pageTitle("roundsOverview"),
              to: "/innovation-rounds?tab=overview",
              icon: BarChart3,
              isMatch: (p: string, s: string) =>
                (p === "/innovation-rounds" || p === "/innovation-rounds/overview") &&
                (!s ||
                  s.includes("tab=overview") ||
                  (!s.includes("tab=list") && !s.includes("tab=create") && !s.includes("tab=templates"))),
            },
            {
              label: pageTitle("roundsList"),
              to: "/innovation-rounds?tab=list",
              icon: ListOrdered,
              isMatch: (p: string, s: string) =>
                p === "/innovation-rounds/list" || (p === "/innovation-rounds" && s.includes("tab=list")),
            },
            {
              label: pageTitle("roundsCreate"),
              to: "/innovation-rounds?tab=create",
              icon: PlusCircle,
              isMatch: (p: string, s: string) =>
                p === "/innovation-rounds/create" || (p === "/innovation-rounds" && s.includes("tab=create")),
            },
            ...(!isFacultyAdminUser
              ? [
                  {
                    label: pageTitle("facultySchedule"),
                    to: "/faculty/schedule",
                    icon: CalendarClock,
                    isMatch: (p: string) => p === "/faculty/schedule",
                  },
                ]
              : []),
          ],
        },
        {
          label: "Cấu hình",
          icon: Settings2,
          show: isUniversityAdminUser,
          children: [
            {
              label: pageTitle("scoringRules"),
              to: "/innovation-rounds/scoring-rules",
              icon: FileText,
              isMatch: (p: string) => p === "/innovation-rounds/scoring-rules",
            },
            {
              label: pageTitle("roundsTemplates"),
              to: "/innovation-rounds?tab=templates",
              icon: FileSpreadsheet,
              isMatch: (p: string, s: string) =>
                p === "/innovation-rounds/templates" ||
                (p === "/innovation-rounds" && s.includes("tab=templates")) ||
                p.startsWith("/templates"),
            },
            {
              label: pageTitle("duplicateScan"),
              to: "/innovation-rounds/duplicate-scan",
              icon: ScanSearch,
              isMatch: (p: string) => p === "/innovation-rounds/duplicate-scan",
            },
          ],
        },
        {
          label: pageTitle("universityCouncils"),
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
            ...(canCreateSchoolCouncil
              ? [
                  {
                    label: "Thành lập hội đồng",
                    to: "/councils/plan?level=TRUONG",
                    icon: PlusCircle,
                    isMatch: (p: string, s: string) => p === "/councils/plan" && s.includes("level=TRUONG"),
                  },
                ]
              : []),
            {
              label: "Kết quả hội đồng",
              to: "/university/councils?tab=results",
              icon: BarChart3,
              isMatch: (p: string, s: string) => p === "/university/councils" && s.includes("tab=results"),
            },
          ],
        },
      ].filter((i) => i.show),
    },
    {
      label: NAV_GROUP.system,
      items: [
        {
          label: pageTitle("users"),
          to: "/users",
          icon: Users,
          show: isSystemAdminUser,
          isMatch: (p: string) => p === "/users",
        },
        {
          label: pageTitle("departments"),
          to: "/departments",
          icon: Building2,
          show: isSystemAdminUser,
          isMatch: (p: string) => p === "/departments",
        },
        {
          label: pageTitle("backup"),
          to: "/system-backup",
          icon: Database,
          show: isSystemAdminUser,
          isMatch: (p: string) => p === "/system-backup",
        },
      ].filter((i) => i.show),
    },
  ];

  // ẩn các link vai trò của người dùng không mở được (cùng bảng với route guard), rồi bỏ mục/nhóm đã rỗng
  const navGroups: NavGroup[] = innovationGroups
    .map((g) => ({
      ...g,
      items: g.items
        .map((item) =>
          item.children ? { ...item, children: item.children.filter((c) => canAccessPath(user, c.to)) } : item,
        )
        .filter((item) => (item.children ? item.children.length > 0 : !item.to || canAccessPath(user, item.to))),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm lg:hidden animate-in fade-in duration-300"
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
          "lg:static lg:translate-x-0 lg:z-auto",
          isDesktopCollapsed ? "lg:w-[72px] lg:opacity-100" : "lg:w-64 lg:opacity-100",
          className,
        )}
      >
        <div className="w-full h-full flex flex-col min-h-0 overflow-hidden">
          {/* Logo block */}
          <div
            className={cn(
              "flex items-center border-b border-slate-100 transition-all duration-200 shrink-0",
              isDesktopCollapsed ? "h-16 justify-center px-2" : "h-16 justify-between px-5",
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
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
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
          <nav
            className={cn(
              "flex flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden no-scrollbar py-3 scroll-smooth",
              isDesktopCollapsed ? "px-2" : "px-3",
            )}
          >
            {navGroups.map((group, gi) => (
              <div key={gi} className="space-y-1">
                {/* Group label or divider */}
                {group.label &&
                  (isDesktopCollapsed ? (
                    gi > 0 && <div className="my-2 border-t border-slate-200/80 mx-2" />
                  ) : (
                    <p className="px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-500 leading-snug select-none">
                      {group.label}
                    </p>
                  ))}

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
                  ),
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
                  "hidden lg:flex w-full items-center rounded-xl p-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-[#21409A] transition-colors cursor-pointer",
                  isDesktopCollapsed ? "justify-center" : "gap-3",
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

            {/* "Hướng dẫn sử dụng" ẩn cho tới khi có trang hướng dẫn (nút cũ không làm gì) */}
            {!isDesktopCollapsed && (
              <p className="pt-1 text-center text-xs text-slate-300">
                © {new Date().getFullYear()} ĐH Công nghiệp TP.HCM
              </p>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
