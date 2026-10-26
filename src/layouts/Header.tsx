import { useNavigate } from "react-router-dom";
import { Bell, Menu, User, KeyRound, LogOut, Loader2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useLogout } from "@/features/auth/hooks/useLogout";
import iuhLogoWhite from "@/assets/2. Logo rút gọn/Logo rút gọn_bản vàng - trắng.png";

interface HeaderProps {
  onMenuToggle: () => void;
  isSidebarOpen: boolean;
  isDesktopCollapsed?: boolean;
  onToggleDesktop?: () => void;
}

export function Header({ onMenuToggle, isSidebarOpen, isDesktopCollapsed = false, onToggleDesktop }: HeaderProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { mutate: logout, isPending: isLoggingOut } = useLogout();

  const displayName = user?.fullName ?? user?.personalId ?? "Người dùng";
  const initials = displayName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header
      id="main-header"
      className="sticky top-0 z-20 flex h-16 items-center gap-3 bg-[#21409A] px-4 shadow-md md:px-6"
    >
      {/* ── Hamburger toggle (Mobile & Desktop) ────────────────────── */}
      <Button
        id="sidebar-toggle"
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Thu gọn hoặc mở rộng menu bên trái"
        title={isDesktopCollapsed ? "Mở menu bên trái" : "Thu gọn menu bên trái"}
        onClick={() => {
          if (window.innerWidth >= 768 && onToggleDesktop) {
            onToggleDesktop();
          } else {
            onMenuToggle();
          }
        }}
        className={cn("text-white/80 hover:bg-white/10 hover:text-white transition-colors", isSidebarOpen && "text-white")}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* ── IUH logo (mobile) ────────────────────────────────────────── */}
      <img src={iuhLogoWhite} alt="IUH" className="h-8 w-auto object-contain md:hidden" />

      {/* ── System title ─────────────────────────────────────────────── */}
      <h1 className="flex-1 text-sm font-semibold uppercase tracking-wide text-white md:text-base">
        HỆ THỐNG QUẢN LÝ SÁNG KIẾN
      </h1>

      {/* ── Actions ──────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1">
        {/* Notification bell */}
        <Button
          id="notification-bell"
          variant="ghost"
          size="icon"
          aria-label="Thông báo"
          className="relative text-white/70 hover:bg-white/10 hover:text-white"
        >
          <Bell className="h-5 w-5" />
          <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FDB924]" />
        </Button>

        {/* ── Profile dropdown (shadcn DropdownMenu) ─────────────────── */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              id="profile-dropdown-trigger"
              variant="ghost"
              className="group flex items-center gap-2 px-2 text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white/30"
            >
              {/* Avatar circle */}
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FDB924] text-xs font-bold text-[#21409A]">
                {initials}
              </div>
              <span className="hidden text-sm font-medium md:block">{displayName}</span>
              <ChevronDown className="h-4 w-4 opacity-70 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
              <span className="font-semibold text-gray-900">{displayName}</span>
              <span className="text-xs text-gray-400">{user?.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            <DropdownMenuItem id="menu-profile" onSelect={() => navigate("/profile")}>
              <User className="mr-2 h-4 w-4 text-gray-400" />
              Thông tin cá nhân
            </DropdownMenuItem>

            <DropdownMenuItem id="menu-change-password" onSelect={() => navigate("/change-password")}>
              <KeyRound className="mr-2 h-4 w-4 text-gray-400" />
              Đổi mật khẩu
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              id="menu-logout"
              disabled={isLoggingOut}
              onSelect={() => logout()}
              className="text-red-600 focus:bg-red-50 focus:text-red-600"
            >
              {isLoggingOut
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <LogOut className="mr-2 h-4 w-4" />}
              Đăng xuất
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
