import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  Users,
  HelpCircle,
  X,
  Shield,
  CalendarRange,
  Building2,
  Star,
  ChevronDown,
  BarChart3,
  ListOrdered,
  FileSpreadsheet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import iuhLogo from "@/assets/1. Logo chính thức/Logo chính thức.png";
import { useAuth } from "@/context/AuthContext";
import {
  canCreateInnovation,
  canManageCouncils,
  canManageUsers,
  canScore,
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

// ─── Component ────────────────────────────────────────────────────────────────

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
  isDesktopCollapsed?: boolean;
}

function NavItemLink({ label, to, icon: Icon, isMatch, onItemClick }: NavItem & { onItemClick?: () => void }) {
  return (
    <NavLink
      to={to!}
      id={`nav-${to?.replace(/\//g, "-").replace(/^-/, "")}`}
      onClick={onItemClick}
      className={({ isActive }) => {
        const active = isMatch ? isMatch(window.location.pathname) : isActive;
        return cn(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium overflow-hidden",
          "transition-all duration-200 ease-in-out",
          active
            ? "bg-[#21409A]/10 text-[#21409A]"
            : "text-gray-600 hover:bg-gray-100 hover:text-[#21409A]"
        );
      }}
    >
      {({ isActive }) => {
        const active = isMatch ? isMatch(window.location.pathname) : isActive;
        return (
          <>
            {active && <span className="absolute left-0 top-1/2 h-2/3 w-1 -translate-y-1/2 rounded-r-full bg-[#21409A]" />}
            <Icon
              className={cn(
                "h-[18px] w-[18px] shrink-0 transition-colors",
                active ? "text-[#21409A]" : "text-gray-400 group-hover:text-[#21409A]"
              )}
            />
            <span className="flex-1">{label}</span>
          </>
        );
      }}
    </NavLink>
  );
}

function NavDropdownItem({
  label,
  icon: Icon,
  children,
  onItemClick,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children: NavSubItem[];
  onItemClick?: () => void;
}) {
  const location = useLocation();

  // Check if any child item is active
  const isAnyChildActive = children.some((c) =>
    c.isMatch
      ? c.isMatch(location.pathname, location.search)
      : location.pathname + location.search === c.to
  );

  const [isOpen, setIsOpen] = useState(isAnyChildActive);

  // Auto-expand when child route is accessed
  useEffect(() => {
    if (isAnyChildActive) {
      setIsOpen(true);
    }
  }, [isAnyChildActive]);

  return (
    <div className="space-y-1">
      {/* Dropdown Parent Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          "group relative flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-in-out cursor-pointer",
          isAnyChildActive
            ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
            : "text-gray-600 hover:bg-gray-100 hover:text-[#21409A]"
        )}
      >
        <div className="flex items-center gap-3">
          {isAnyChildActive && (
            <span className="absolute left-0 top-1/2 h-2/3 w-1 -translate-y-1/2 rounded-r-full bg-[#21409A]" />
          )}
          <Icon
            className={cn(
              "h-[18px] w-[18px] shrink-0 transition-colors",
              isAnyChildActive ? "text-[#21409A]" : "text-gray-400 group-hover:text-[#21409A]"
            )}
          />
          <span className="truncate">{label}</span>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-gray-400 transition-transform duration-200 group-hover:text-[#21409A]",
            isOpen && "rotate-180 text-[#21409A]"
          )}
        />
      </button>

      {/* Submenu Children */}
      {isOpen && (
        <div className="relative ml-4 pl-3.5 space-y-1 border-l-2 border-blue-100 py-1 transition-all duration-200">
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
                  "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150 ease-in-out",
                  active
                    ? "bg-[#21409A]/10 text-[#21409A] font-semibold"
                    : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                )}
              >
                {active && (
                  <span className="absolute -left-[18px] top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#21409A] ring-2 ring-white" />
                )}
                {SubIcon && (
                  <SubIcon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-colors",
                      active ? "text-[#21409A]" : "text-gray-400 group-hover:text-gray-700"
                    )}
                  />
                )}
                <span className="truncate">{subItem.label}</span>
              </NavLink>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Sidebar({ isOpen = true, onClose, className, isDesktopCollapsed = false }: SidebarProps) {
  const { user } = useAuth();

  // Role-aware display name
  const roleNames = user?.roles?.map((r) => getRoleLabel(r.name)).slice(0, 1).join("") ?? "";

  // Build nav groups based on user roles
  const navGroups: NavGroup[] = [
    {
      label: undefined,
      items: [
        { 
          label: "Trang chủ", 
          to: "/dashboard", 
          icon: LayoutDashboard, 
          show: true,
          isMatch: (p: string) => p === "/dashboard"
        },
      ],
    },
    {
      label: "Sáng kiến",
      items: [
        {
          label: "Sáng kiến của tôi",
          to: "/innovations",
          icon: FileText,
          show: canCreateInnovation(user),
          isMatch: (p: string) => p === "/innovations" || (p.startsWith("/innovations/") && p !== "/innovations/create")
        },
        {
          label: "Tạo sáng kiến mới",
          to: "/innovations/create",
          icon: PlusCircle,
          show: canCreateInnovation(user),
          isMatch: (p: string) => p === "/innovations/create"
        },
        {
          label: "Quản lý Đợt sáng kiến",
          icon: CalendarRange,
          show: true,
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
              label: "Tạo đợt sáng kiến",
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
      ].filter((i) => i.show),
    },
    {
      label: "Hội đồng",
      items: [
        {
          label: canManageCouncils(user) ? "Quản lý Hội đồng" : "Chấm điểm",
          to: "/councils",
          icon: canManageCouncils(user) ? Shield : Star,
          show: canManageCouncils(user) || canScore(user),
        },
      ].filter((i) => i.show),
    },
    {
      label: "Quản trị",
      items: [
        {
          label: "Quản lý Người dùng",
          to: "/users",
          icon: Users,
          show: canManageUsers(user),
        },
        {
          label: "Phòng / Khoa",
          to: "/departments",
          icon: Building2,
          show: canManageUsers(user),
        },
      ].filter((i) => i.show),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm md:hidden"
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
          "bg-white border-r border-gray-200",
          "transition-[width,opacity] duration-200 ease-in-out md:overflow-hidden",
          isOpen ? "translate-x-0 w-64" : "-translate-x-full w-64",
          "md:static md:translate-x-0 md:z-auto",
          isDesktopCollapsed ? "md:w-0 md:border-r-0 md:opacity-0 pointer-events-none" : "md:w-64 md:opacity-100",
          className
        )}
      >
        {/* Fixed-width inner container prevents reflow and visual bleeding during transition */}
        <div className="w-64 h-full flex flex-col shrink-0">
          {/* Logo block */}
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <img
            src={iuhLogo}
            alt="Industrial University of Ho Chi Minh City"
            className="h-12 w-auto object-contain"
          />
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Role indicator */}
        {roleNames && (
          <div className="border-b border-gray-100 px-5 py-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#21409A]/10 px-2.5 py-1 text-xs font-medium text-[#21409A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#21409A]" />
              {roleNames}
            </span>
          </div>
        )}

        {/* Navigation groups */}
        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4">
          {navGroups.map((group, gi) => (
            <div key={gi} className="space-y-1">
              {group.label && (
                <p className="px-4 py-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400">
                  {group.label}
                </p>
              )}
              {group.items.map((item) =>
                item.children && item.children.length > 0 ? (
                  <NavDropdownItem
                    key={item.label}
                    label={item.label}
                    icon={item.icon}
                    children={item.children}
                    onItemClick={onClose}
                  />
                ) : (
                  <NavItemLink key={(item.to || "") + item.label} {...item} onItemClick={onClose} />
                )
              )}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="border-t border-gray-100 px-3 py-4">
          <button
            type="button"
            id="nav-help"
            className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-400 transition-colors hover:bg-gray-50 hover:text-[#21409A]"
          >
            <HelpCircle className="h-[18px] w-[18px] shrink-0" />
            Hướng dẫn sử dụng
          </button>
          <p className="mt-2 text-center text-[10px] text-gray-300">
            © {new Date().getFullYear()} Đại học Công nghiệp TP.HCM
          </p>
        </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
