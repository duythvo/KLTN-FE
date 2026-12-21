import { cn } from "@/lib/utils";
import { CalendarRange, FileSpreadsheet, LayoutDashboard, PlusCircle } from "lucide-react";
import React from "react";

/** Các tab của trang đợt sáng kiến. */
export type RoundTabId = "overview" | "list" | "create" | "templates";

interface TabItem {
  id: RoundTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

const TABS: TabItem[] = [
  {
    id: "overview",
    label: "Tổng quan",
    icon: LayoutDashboard,
    description: "Bảng điều khiển & tiến độ các giai đoạn",
  },
  {
    id: "list",
    label: "Danh sách đợt sáng kiến",
    icon: CalendarRange,
    description: "Quản lý & tra cứu các đợt sáng kiến",
  },
  {
    id: "create",
    label: "Tạo đợt sáng kiến",
    icon: PlusCircle,
    description: "Quy trình thiết lập đợt mới 4 bước",
  },
  {
    id: "templates",
    label: "Cấu hình biểu mẫu",
    icon: FileSpreadsheet,
    description: "Biểu mẫu động & trường dữ liệu tương tác",
  },
];

interface RoundSubNavbarProps {
  activeTab: RoundTabId;
  onTabChange: (tab: RoundTabId) => void;
  className?: string;
  hasDraft?: boolean;
}

/** Thanh tab con của trang đợt sáng kiến. */
export function RoundSubNavbar({ activeTab, onTabChange, className, hasDraft = false }: RoundSubNavbarProps) {
  return (
    <div
      className={cn("rounded-2xl border border-slate-200/90 bg-white/80 p-1.5 shadow-xs backdrop-blur-md", className)}
    >
      <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" aria-label="Phân mục Quản lý Đợt sáng kiến">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              id={`tab-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "group relative flex items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 sm:justify-start",
                isActive
                  ? "bg-[#21409A] text-white shadow-md shadow-[#21409A]/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98]",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                  isActive ? "text-white" : "text-slate-400 group-hover:text-[#21409A]",
                )}
              />
              <span className="truncate">{tab.label}</span>

              {/* Special indicator for create draft or updates */}
              {tab.id === "create" && hasDraft && (
                <span
                  title="Có bản nháp chưa lưu"
                  className={cn(
                    "ml-auto h-2 w-2 rounded-full",
                    isActive ? "bg-amber-300 ring-2 ring-white/50" : "bg-amber-500 animate-pulse",
                  )}
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
