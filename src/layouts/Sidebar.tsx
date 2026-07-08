import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  Users,
  HelpCircle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
// IUH official logo (full — with university name text)
import iuhLogo from "@/assets/1. Logo chính thức/Logo chính thức.png";

// ─── Navigation config ────────────────────────────────────────────────────────

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Trang chủ", to: "/dashboard", icon: LayoutDashboard },
  { label: "Sáng kiến của tôi", to: "/my-initiatives", icon: FileText },
  { label: "Tạo sáng kiến mới", to: "/create", icon: PlusCircle },
  { label: "Quản lý người dùng", to: "/users", icon: Users },
];

// ─── Component ────────────────────────────────────────────────────────────────

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
}

export function Sidebar({ isOpen = true, onClose, className }: SidebarProps) {
  return (
    <>
      {/* ── Mobile overlay backdrop ─────────────────────────────────────── */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar panel ──────────────────────────────────────────────── */}
      <aside
        id="main-sidebar"
        aria-label="Navigation sidebar"
        className={cn(
          // Size + positioning — always full viewport height
          "fixed inset-y-0 left-0 z-30 flex w-64 flex-col",
          // White background with a subtle right border
          "bg-white border-r border-gray-200",
          // Smooth slide on mobile
          "transition-transform duration-300 ease-in-out",
          isOpen ? "translate-x-0" : "-translate-x-full",
          // Desktop: always visible, part of normal flow
          "md:static md:translate-x-0 md:z-auto",
          className
        )}
      >
        {/* ── Logo block ────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center">
            {/* IUH official logo — includes university name in the image */}
            <img
              src={iuhLogo}
              alt="Industrial University of Ho Chi Minh City"
              className="h-12 w-auto object-contain"
            />
          </div>
          {/* Mobile close button */}
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Navigation ────────────────────────────────────────────────── */}
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              id={`nav-${to.replace(/\//g, "")}`}
              end={to === "/dashboard"}
              className={({ isActive }) =>
                cn(
                  // Base style
                  "group flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium",
                  "transition-all duration-150 ease-in-out",
                  isActive
                    ? // Active: solid IUH blue bg + white text
                      "bg-[#21409A] text-white shadow-sm"
                    : // Idle: dark text, hover to light blue tint
                      "text-gray-600 hover:bg-[#21409A]/8 hover:text-[#21409A]"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      "h-[18px] w-[18px] shrink-0",
                      isActive
                        ? "text-white"
                        : "text-gray-400 group-hover:text-[#21409A]"
                    )}
                  />
                  <span className="flex-1">{label}</span>
                  {/* Active right-side indicator bar */}
                  {isActive && (
                    <span className="h-5 w-[3px] rounded-full bg-white/60" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* ── Footer help link ──────────────────────────────────────────── */}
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
