import { NavLink } from "react-router-dom";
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
  canManageTemplates,
} from "@/lib/roleUtils";

// ─── Navigation config ────────────────────────────────────────────────────────

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  /** If true, this item is only shown when the predicate returns true */
  show?: boolean;
  /** Custom matcher for active state */
  isMatch?: (pathname: string) => boolean;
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
}

function NavItemLink({ label, to, icon: Icon, isMatch }: NavItem) {
  return (
    <NavLink
      to={to}
      id={`nav-${to.replace(/\//g, "-").replace(/^-/, "")}`}
      className={({ isActive }) => {
        // use standard isActive unless custom match is provided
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

export function Sidebar({ isOpen = true, onClose, className }: SidebarProps) {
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
          label: "Đợt Sáng kiến",
          to: "/innovation-rounds",
          icon: CalendarRange,
          show: true,
        },
        {
          label: "Mẫu biểu động",
          to: "/templates",
          icon: FileText,
          show: canManageTemplates(user),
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
          "fixed inset-y-0 left-0 z-30 flex w-64 flex-col",
          "bg-white border-r border-gray-200",
          "transition-transform duration-300 ease-in-out",
          isOpen ? "translate-x-0" : "-translate-x-full",
          "md:static md:translate-x-0 md:z-auto",
          className
        )}
      >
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
              {group.items.map((item) => (
                <NavItemLink key={item.to + item.label} {...item} />
              ))}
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
      </aside>
    </>
  );
}

export default Sidebar;
