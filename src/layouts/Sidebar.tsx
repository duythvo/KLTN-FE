import { canAccessPath, isEvaluationPath } from "@/lib/routeAccess";
import { NO_SCHOOL, SIMPLE_SCHOOL } from "@/features/evaluation/schoolMode";
import { useMyCouncils } from "@/features/councils/hooks/useCouncils";
import { signFlowApi } from "@/features/evaluation/signFlowApi";
import { meetingApi } from "@/features/evaluation/meeting/api";
import { evaluationApi } from "@/features/evaluation/api";
import { schoolCouncilApi } from "@/features/evaluation/schoolCouncilApi";
import { currentPeriod, stageReached } from "@/features/evaluation/stages";
import { useQuery } from "@tanstack/react-query";
import iuhLogo from "@/assets/1. Logo chính thức/Logo chính thức.webp";
import iuhLogoMini from "@/assets/2. Logo rút gọn/Logo rút gọn.webp";
import { useAuth } from "@/context/AuthContext";
import { History as HistoryIcon, FolderArchive, PenLine } from "lucide-react";
import {
canCreateCouncil,
canCreateInnovation,
getPrimaryRoleLabel,
isAdmin,
isDeptAdmin,
canUseEvaluation,
canUseInnovation,
isEmulationCouncilMember,
isPartyCellMember,
isStaff,
isTchcAdmin,
isUniversityAdmin,
isUnitOperator,
declaresEvaluation,
} from "@/lib/roleUtils";
import { cn } from "@/lib/utils";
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
KeyRound,
Landmark,
LayoutDashboard,
Lightbulb,
ListOrdered,
PlusCircle,
ShieldCheck,
UserCheck,
UserCircle,
Users,
Vote,
X,
} from "lucide-react";
import { useEffect,useState } from "react";
import { NavLink,useLocation } from "react-router-dom";

export type NavModule = "INNOVATION" | "EVALUATION";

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
  /** số việc đang chờ; 0 / không có thì không hiện */
  badge?: number;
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
  badge,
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
          {!!badge && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" aria-label={`${badge} việc đang chờ`} />}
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
            {!!badge && <span className="ml-auto min-w-5 rounded-full bg-rose-500 px-1.5 text-center text-xs font-semibold leading-5 text-white" aria-label={`${badge} việc đang chờ`}>{badge > 99 ? "99+" : badge}</span>}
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
  const location = useLocation();
  // số đếm trên menu: cùng khoá cache với trang Văn bản ký / Bỏ phiếu nên tự cập nhật khi ký / bỏ phiếu; lỗi thì không hiện số
  const signBox = useQuery({ queryKey: ["sign-requests", "waiting"], queryFn: () => signFlowApi.list("waiting"), enabled: canUseEvaluation(user), staleTime: 60_000 });
  const votes = useQuery({ queryKey: ["open-votes"], queryFn: meetingApi.openForMe, enabled: canUseEvaluation(user), staleTime: 60_000 });
  // việc theo giai đoạn: mục chỉ hiện khi đợt đã tới giai đoạn có việc của mình (qua rồi vẫn hiện để xem lại)
  const evalPeriods = useQuery({ queryKey: ["evaluation-periods"], queryFn: evaluationApi.getPeriods, enabled: canUseEvaluation(user), staleTime: 60_000 });
  const period = currentPeriod(evalPeriods.data ?? []);
  const reached = (key: string) => stageReached(period, key);
  // thành viên Hội đồng trường (tạm thời theo đợt): có tên trong hội đồng nào (đang diễn ra hoặc đã qua — xem lịch sử)
  const schoolCouncilHistory = useQuery({ queryKey: ["school-council", "my-history"], queryFn: schoolCouncilApi.myHistory,
    enabled: canUseEvaluation(user), staleTime: 60_000 });
  const inSchoolCouncil = (schoolCouncilHistory.data?.length ?? 0) > 0;
  const waitingToSign = (signBox.data ?? []).filter((r) => r.myPendingStepId).length;
  const openVotes = votes.data?.length ?? 0;
  // số đỏ: chỉ vòng mình chưa bỏ phiếu (bỏ phiếu xong trang bỏ phiếu làm mới "open-votes" → số mất)
  const unvotedVotes = (votes.data ?? []).filter((s) => !s.hasVoted).length;

  // Role-aware display name
  const roleNames = getPrimaryRoleLabel(user);

  // Check if current user is Super Admin / Full Role / System Admin
  const isSuperUser = isAdmin(user) || user?.roles?.some(r => r.name === "ADMIN");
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
  // Phân hệ Đánh giá: mỗi nhóm menu ứng với một vai trò nghiệp vụ (giống phân hệ Sáng kiến)
  const isUnitOperatorUser = isUnitOperator(user);
  const isPartyCellUser = isPartyCellMember(user);
  const isEmulationCouncilUser = isEmulationCouncilMember(user);
  const isTchcUser = isTchcAdmin(user);
  /** Ô ?tab= của trang bình xét đơn vị — cùng bảng alias với normalizeTab của trang. */
  const unitTab = (s: string) => {
    const t = new URLSearchParams(s).get("tab") ?? "";
    if (["unit", "collective", "step4"].includes(t)) return "collective";
    if (["emulation", "proposal", "submit", "dossier", "step5"].includes(t)) return "proposal";
    return "meeting_individual";
  };

  // Helper to determine evaluation domain
  const [chosenModule, setActiveModule] = useState<NavModule>(() => {
    if (isEvaluationPath(location.pathname)) return "EVALUATION";
    const saved = localStorage.getItem("sidebar_active_module") as NavModule | null;
    return saved === "EVALUATION" ? "EVALUATION" : "INNOVATION";
  });

  // Keep active module in sync if the user navigates directly
  useEffect(() => {
    if (isEvaluationPath(location.pathname)) {
      setActiveModule("EVALUATION");
    } else if (
      location.pathname === "/dashboard" ||
      location.pathname.startsWith("/innovations") ||
      location.pathname.startsWith("/faculty/") ||
      location.pathname.startsWith("/innovation-rounds") ||
      location.pathname.startsWith("/templates") ||
      location.pathname.startsWith("/university/") ||
      location.pathname === "/council/scoring" ||
      location.pathname === "/council/evaluations"
    ) {
      setActiveModule("INNOVATION");
    }
  }, [location.pathname]);

  // Phân hệ theo vai trò: chỉ vào được một bên thì luôn ở bên đó và ẩn nút chuyển; nhiều vai trò thì vào hợp các phân hệ
  const hasInnovation = canUseInnovation(user), hasEvaluation = canUseEvaluation(user);
  const bothModules = hasInnovation && hasEvaluation;
  const activeModule: NavModule = !hasEvaluation ? "INNOVATION" : !hasInnovation ? "EVALUATION" : chosenModule;

  const handleSwitchModule = (mod: NavModule) => {
    setActiveModule(mod);
    localStorage.setItem("sidebar_active_module", mod);
  };

  // Shared System and Account Groups
  const commonSystemGroups: NavGroup[] = [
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
          label: "Sao lưu và nhật ký",
          to: "/system-backup",
          icon: Database,
          show: isSystemAdminUser,
          isMatch: (p: string) => p === "/system-backup",
        },
      ].filter((i) => i.show),
    },
    {
      label: "Tài khoản cá nhân",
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
  ];

  // 1. INNOVATION (Quản lý Sáng kiến) Module Groups
  const innovationGroups: NavGroup[] = [
    {
      label: "Sáng kiến Cá nhân",
      items: [
        {
          label: "Trang chủ",
          to: "/dashboard",
          icon: LayoutDashboard,
          // trang mặc định sau đăng nhập (route "/") — ai cũng vào được
          show: true,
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
          label: "Tạo sáng kiến mới",
          to: "/innovations/create",
          icon: PlusCircle,
          show: isStaffUser,
          isMatch: (p: string) => p === "/innovations/create",
        },
      ].filter((i) => i.show),
    },
    {
      label: "Hội đồng Sáng kiến",
      items: [
        {
          label: "Hội đồng của tôi",
          to: "/council/scoring",
          icon: ClipboardCheck,
          show: isInnovationCouncilUser,
          isMatch: (p: string) => p === "/council/scoring" || (p.startsWith("/councils/") && !p.startsWith("/faculty/") && !p.startsWith("/university/")),
        },
        {
          label: "Kết quả đánh giá",
          to: "/council/evaluations",
          icon: Award,
          show: isInnovationCouncilUser,
          isMatch: (p: string) => p === "/council/evaluations",
        },
      ].filter((i) => i.show),
    },
    {
      label: "Quản trị cấp Khoa",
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
            ...(canCreateFacultyCouncil ? [{
              label: "Thành lập hội đồng",
              to: "/faculty/councils?action=create",
              icon: PlusCircle,
              isMatch: (p: string, s: string) =>
                p === "/faculty/councils" && s.includes("action=create"),
            }] : []),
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
    {
      label: "Quản trị cấp Trường (QLKH)",
      items: [
        {
          label: "Danh sách sáng kiến toàn trường",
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
              label: "Danh sách đợt",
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
              label: "Thư viện bộ điểm", to: "/innovation-rounds/scoring-rules", icon: FileText,
              isMatch: (p: string) => p === "/innovation-rounds/scoring-rules",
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
            ...(canCreateSchoolCouncil ? [{
              label: "Thành lập hội đồng",
              to: "/university/councils?action=create",
              icon: PlusCircle,
              isMatch: (p: string, s: string) =>
                p === "/university/councils" && s.includes("action=create"),
            }] : []),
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
    ...commonSystemGroups,
  ];

  // 2. EVALUATION & EMULATION (Đánh giá & Thi đua Khen thưởng) Module Groups
  const evaluationGroups: NavGroup[] = [
    {
      label: "Tổng quan & Tiến độ",
      items: [
        {
          label: "Tổng quan",
          to: "/evaluation/dashboard",
          icon: LayoutDashboard,
          show: true,
          isMatch: (p: string) => p === "/evaluation/dashboard",
        },
        // "Lộ trình quy trình" bỏ khỏi menu: stepper ở Tổng quan đã có, link "Xem chi tiết quy trình" dẫn tới /evaluation/workflow
        {
          // văn bản điền từ biểu mẫu đi qua luồng ký: chờ tôi ký / tôi gửi
          label: "Văn bản ký",
          to: "/evaluation/sign-requests",
          icon: PenLine,
          show: true,
          badge: waitingToSign,
          isMatch: (p: string) => p.startsWith("/evaluation/sign-requests"),
        },
      ],
    },
    {
      // Mọi viên chức tự kê khai (backend /personal-evaluations/my-dossier chỉ cần đăng nhập)
      label: "Đánh giá Cá nhân",
      items: [
        {
          label: "Kê khai của tôi",
          to: "/evaluation/my-dossier",
          icon: FileText,
          show: declaresEvaluation(user) && reached("STAGE_1_INDIVIDUAL"), // TC-HC / Hội đồng trường (không kiêm GV) và Bí thư chi bộ không kê khai
          isMatch: (p: string) => p === "/evaluation/my-dossier",
        },
        {
          label: "Lịch sử thi đua",
          to: "/evaluation/my-history",
          icon: HistoryIcon,
          show: true,
          isMatch: (p: string) => p === "/evaluation/my-history",
        },
        {
          label: "Hồ sơ đã nộp",
          to: "/evaluation/submitted-dossiers",
          icon: FolderArchive,
          show: true,
          isMatch: (p: string) => p.startsWith("/evaluation/submitted-dossiers"),
        },
        {
          label: "Hội đồng trường",
          to: "/evaluation/school-council",
          icon: Gavel,
          show: (isEmulationCouncilUser && reached("STAGE_4_COUNCIL_APPRAISAL")) || inSchoolCouncil,
          isMatch: (p: string) => p === "/evaluation/school-council",
        },
        {
          label: "Bổ sung lý lịch (09/10)",
          to: "/evaluation/cv-supplement",
          icon: UserCheck,
          // Phiếu bổ sung lý lịch chưa dùng trong phạm vi hiện tại — ẩn khỏi menu, route giữ nguyên.
          show: false,
          isMatch: (p: string) => p === "/evaluation/cv-supplement",
        },
        {
          label: "Bỏ phiếu bình xét",
          to: "/evaluation/unit-voting",
          icon: Vote,
          // chỉ hiện khi có phiên bỏ phiếu đang mở cho mình (hoặc đang đứng ở trang này); link cũ vẫn mở được
          show: openVotes > 0 || location.pathname === "/evaluation/unit-voting",
          badge: unvotedVotes,
          isMatch: (p: string) => p === "/evaluation/unit-voting",
        },
      ].filter((i) => i.show),
    },
    {
      // Trưởng Khoa / Trưởng đơn vị / QTV Khoa / Thư ký đơn vị — từng mục còn lọc theo ROUTE_ROLES
      // (vd. "Duyệt hồ sơ" chỉ lãnh đạo, thư ký dùng "Nhập hộ")
      label: "Quản lý cấp Đơn vị",
      items: [
        {
          label: "Duyệt hồ sơ viên chức",
          to: "/unit/staff-evaluations",
          icon: Users,
          show: isUnitOperatorUser && reached("STAGE_1_INDIVIDUAL"),
          isMatch: (p: string) => p === "/unit/staff-evaluations" || p === "/unit/dossier" || p === "/unit/dossiers",
        },
        {
          label: "Nhập hộ hồ sơ nhân sự",
          to: "/unit/proxy-evaluation",
          icon: UserCheck,
          show: false, // tạm ẩn nộp hộ (PHASE-16 E) — bật lại: isUnitOperatorUser
          isMatch: (p: string) => p === "/unit/proxy-evaluation",
        },
        {
          label: "Họp & bình xét đơn vị",
          icon: Building2,
          show: isUnitOperatorUser && reached("STAGE_3_UNIT_MEETING"),
          children: [
            {
              label: "Họp & bình xét cá nhân",
              to: "/unit/quality-evaluation?tab=meeting_individual",
              icon: Vote,
              isMatch: (p: string, s: string) =>
                p === "/unit/voting-room" || (p === "/unit/quality-evaluation" && unitTab(s) === "meeting_individual"),
            },
            {
              label: "Đánh giá tập thể khoa",
              to: "/unit/quality-evaluation?tab=collective",
              icon: Award,
              isMatch: (p: string, s: string) => p === "/unit/quality-evaluation" && unitTab(s) === "collective",
            },
            {
              label: "Tổng hợp & gửi TC-HC",
              to: "/unit/quality-evaluation?tab=proposal",
              icon: ClipboardCheck,
              isMatch: (p: string, s: string) =>
                p === "/unit/emulation-proposal" || (p === "/unit/quality-evaluation" && unitTab(s) === "proposal"),
            },
          ],
        },
        {
          label: "Nạp điểm tháng của đơn vị",
          to: "/admin/monthly-ratings",
          icon: FileSpreadsheet,
          // TC-HC đã có mục ban hành điểm tháng ở nhóm của mình — tránh lặp link
          show: isUnitOperatorUser && !isTchcUser,
          isMatch: (p: string) => p === "/admin/monthly-ratings",
        },
        {
          label: "Lịch sử thi đua đơn vị",
          to: "/unit/history-review",
          icon: HistoryIcon,
          show: isUnitOperatorUser && !isTchcUser,
          isMatch: (p: string) => p === "/unit/history-review",
        },
      ].filter((i) => i.show),
    },
    {
      label: "Chi bộ Đảng",
      items: [
        {
          label: "Nhận xét Đảng viên",
          to: "/party/evaluation-reviews",
          icon: ShieldCheck,
          show: isPartyCellUser && reached("STAGE_1_INDIVIDUAL"),
          isMatch: (p: string) => p === "/party/evaluation-reviews",
        },
      ].filter((i) => i.show),
    },
    {
      // Chủ tịch / TV HĐ Trường + TC-HC (thường trực) — mirror SCHOOL_ROLES của CouncilAppraisalController
      label: "Hội đồng TĐKT Trường",
      items: [
        {
          label: "Thẩm định hồ sơ toàn trường",
          to: "/council/appraisal-dashboard",
          icon: Gavel,
          show: isEmulationCouncilUser && !NO_SCHOOL, // deploy_v6: không còn cấp Trường
          isMatch: (p: string) => p === "/council/appraisal-dashboard",
        },
        {
          label: "Bỏ phiếu kín điện tử",
          to: "/council/voting-room",
          icon: Vote,
          show: isEmulationCouncilUser && !SIMPLE_SCHOOL, // cấp Trường đơn giản: không họp Hội đồng trường
          isMatch: (p: string) => p === "/council/voting-room",
        },
        {
          label: "Quyết định khen thưởng",
          to: "/council/decision-issuance",
          icon: Award,
          show: isEmulationCouncilUser && !NO_SCHOOL,
          isMatch: (p: string) => p === "/council/decision-issuance",
        },
        // "Danh hiệu Cấp cao & Thâm niên" (/council/advanced-awards) ngoài phạm vi hiện tại (chỉ LĐTT, CSTĐCS, tập thể) — ẩn khỏi menu.
      ].filter((i) => i.show),
    },
    {
      label: "Quản trị TC-HC",
      items: [
        {
          label: "Quản lý đợt thi đua",
          to: "/admin/evaluation-periods",
          icon: CalendarRange,
          show: isTchcUser,
          isMatch: (p: string) => p === "/admin/evaluation-periods",
        },
        {
          label: "Duyệt & ban hành điểm tháng",
          to: "/admin/monthly-ratings",
          icon: FileSpreadsheet,
          show: isTchcUser,
          isMatch: (p: string) => p === "/admin/monthly-ratings",
        },
        {
          label: "Xác thực lịch sử thi đua",
          to: "/unit/history-review",
          icon: HistoryIcon,
          show: isTchcUser,
          isMatch: (p: string) => p === "/unit/history-review",
        },
        {
          label: "Cấu hình mẫu biểu",
          to: "/admin/evaluation-templates",
          icon: Files,
          show: isTchcUser,
          isMatch: (p: string) => p.startsWith("/admin/evaluation-templates"),
        },
      ].filter((i) => i.show),
    },
    ...commonSystemGroups,
  ];

  // Select groups based on active module and filter out empty groups
  // hide links the user's roles can't open (same table as the route guards), then drop emptied items/groups
  const navGroups: NavGroup[] = (activeModule === "INNOVATION" ? innovationGroups : evaluationGroups)
    .map((g) => ({
      ...g,
      items: g.items
        .map((item) => (item.children ? { ...item, children: item.children.filter((c) => canAccessPath(user, c.to)) } : item))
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
          isDesktopCollapsed
            ? "lg:w-[72px] lg:opacity-100"
            : "lg:w-64 lg:opacity-100",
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

          {/* Module Switcher: Toggle between Sáng kiến (INNOVATION) and Đánh giá & TĐKT (EVALUATION) */}
          {!bothModules ? null : !isDesktopCollapsed ? (
            <div className="px-3 pt-2.5 pb-2 shrink-0 border-b border-slate-100 bg-slate-50/50">
              <div className="grid grid-cols-2 p-1 bg-slate-200/70 rounded-xl border border-slate-200/80 text-xs font-medium text-slate-600 shadow-inner">
                <button
                  type="button"
                  id="tab-module-innovation"
                  onClick={() => handleSwitchModule("INNOVATION")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg transition-all duration-200 cursor-pointer select-none",
                    activeModule === "INNOVATION"
                      ? "bg-white text-[#21409A] shadow-xs font-bold ring-1 ring-black/5"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/60"
                  )}
                >
                  <Lightbulb className={cn("h-3.5 w-3.5 shrink-0", activeModule === "INNOVATION" ? "text-amber-500" : "text-slate-400")} />
                  <span className="truncate">Sáng kiến</span>
                </button>
                <button
                  type="button"
                  id="tab-module-evaluation"
                  onClick={() => handleSwitchModule("EVALUATION")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg transition-all duration-200 cursor-pointer select-none",
                    activeModule === "EVALUATION"
                      ? "bg-white text-[#21409A] shadow-xs font-bold ring-1 ring-black/5"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/60"
                  )}
                >
                  <Award className={cn("h-3.5 w-3.5 shrink-0", activeModule === "EVALUATION" ? "text-[#21409A]" : "text-slate-400")} />
                  <span className="truncate">Đánh giá</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="px-2 pt-2.5 pb-2 shrink-0 border-b border-slate-100 flex flex-col items-center gap-1.5 bg-slate-50/50">
              <button
                type="button"
                id="tab-module-innovation-mini"
                title="Phân hệ Sáng kiến"
                onClick={() => handleSwitchModule("INNOVATION")}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 cursor-pointer",
                  activeModule === "INNOVATION"
                    ? "bg-[#21409A] text-white shadow-xs font-bold"
                    : "text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                )}
              >
                <Lightbulb className="h-4 w-4" />
              </button>
              <button
                type="button"
                id="tab-module-evaluation-mini"
                title="Phân hệ Đánh giá & Thi đua"
                onClick={() => handleSwitchModule("EVALUATION")}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 cursor-pointer",
                  activeModule === "EVALUATION"
                    ? "bg-[#21409A] text-white shadow-xs font-bold"
                    : "text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                )}
              >
                <Award className="h-4 w-4" />
              </button>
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
                    <p className="px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-500 truncate whitespace-nowrap select-none">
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
                  "hidden lg:flex w-full items-center rounded-xl p-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-[#21409A] transition-colors cursor-pointer",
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
