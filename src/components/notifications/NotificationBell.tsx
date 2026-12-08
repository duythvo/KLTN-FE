import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlarmClock, BadgeCheck, Bell, CalendarCheck2, CheckCheck, FileWarning, ScanSearch, Undo2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { notificationApi, type NotificationDto, type NotificationType } from "@/features/notifications/api";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationType, typeof Bell> = {
  REMINDER_DEADLINE: AlarmClock,
  DOSSIER_RETURNED: Undo2,
  DOSSIER_APPROVED: BadgeCheck,
  MONTHLY_RATING_PUBLISHED: CalendarCheck2,
  MONTHLY_RATING_BATCH_REJECTED: FileWarning,
  REMINDER_REVIEW_DEADLINE: AlarmClock,
  PERIOD_OPENED: CalendarCheck2,
  MONTHLY_RATING_BATCH_SUBMITTED: CalendarCheck2,
  DOSSIER_PROXY_SUBMITTED: BadgeCheck,
  DOSSIER_PENDING_REVIEW: AlarmClock,
  HISTORY_REVIEWED: BadgeCheck,
  UNIT_HEAD_ASSIGNED: BadgeCheck,
  VOTE_OPENED: AlarmClock,
  RATING_IMPORT_REQUESTED: CalendarCheck2,
  DECISION_ISSUED: BadgeCheck,
  DUPLICATE_SUSPECTED: ScanSearch,
};

/** "5 phút trước", "2 giờ trước", "3 ngày trước", hoặc ngày dd/MM/yyyy. */
function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} ngày trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
}

/**
 * Chuông thông báo trên Header: badge số chưa đọc (cập nhật mỗi 60 giây), danh sách 10 thông báo gần nhất.
 * Bấm vào thông báo → đánh dấu đã đọc và điều hướng tới trang liên quan.
 */
export function NotificationBell() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const unread = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: notificationApi.unreadCount,
    // 20 giây + khi quay lại tab: thao tác của người khác hiện số nhanh, không phải chờ 1 phút
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const list = useQuery({ queryKey: ["notifications", "list"], queryFn: () => notificationApi.list(0, 10), enabled: false });
  const refresh = () => cache.invalidateQueries({ queryKey: ["notifications"] });
  const markAll = useMutation({ mutationFn: notificationApi.markAllRead, onSuccess: refresh });

  const open = async (n: NotificationDto) => {
    if (!n.read) {
      try { await notificationApi.markRead(n.id); } catch { /* vẫn điều hướng */ }
      refresh();
    }
    if (n.referenceLink) navigate(n.referenceLink);
  };

  const count = unread.data ?? 0;
  return (
    <DropdownMenu onOpenChange={(o) => { if (o) { void list.refetch(); void unread.refetch(); } }}>
      <DropdownMenuTrigger asChild>
        <Button
          id="notification-bell"
          variant="ghost"
          size="icon"
          aria-label={count > 0 ? `Thông báo, ${count} chưa đọc` : "Thông báo"}
          className="relative text-white/70 hover:bg-white/10 hover:text-white"
        >
          <Bell className="h-5 w-5" />
          {count > 0 && (
            <span aria-hidden="true"
              className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FDB924] px-1 text-[10px] font-bold leading-none text-[#1b347d]">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[22rem] max-w-[calc(100vw-1rem)] p-0">
        <div className="flex items-center justify-between px-3 py-2">
          <DropdownMenuLabel className="p-0 text-sm">Thông báo</DropdownMenuLabel>
          <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" disabled={count === 0 || markAll.isPending}
            onClick={(e) => { e.preventDefault(); markAll.mutate(); }}>
            <CheckCheck className="h-3.5 w-3.5" />Đánh dấu tất cả đã đọc
          </Button>
        </div>
        <DropdownMenuSeparator className="m-0" />
        <div className="max-h-96 overflow-y-auto">
          {list.isFetching && !list.data ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">Đang tải…</p>
          ) : list.isError ? (
            <p role="alert" className="px-3 py-6 text-center text-sm text-red-700">Không tải được thông báo.</p>
          ) : !list.data?.items.length ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">Chưa có thông báo nào.</p>
          ) : list.data.items.map((n) => {
            const Icon = ICONS[n.type] ?? Bell;
            return (
              <DropdownMenuItem key={n.id} onSelect={() => void open(n)}
                className={cn("flex cursor-pointer items-start gap-2.5 rounded-none px-3 py-2.5", !n.read && "bg-blue-50/70")}>
                <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", n.read ? "text-slate-400" : "text-[#21409A]")} />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm leading-snug", n.read ? "text-slate-700" : "font-semibold text-slate-900")}>{n.title}</p>
                  {n.content && <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{n.content}</p>}
                  <p className="mt-1 text-sm text-slate-500">{timeAgo(n.createdAt)}</p>
                </div>
                {!n.read && <span aria-label="Chưa đọc" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#21409A]" />}
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
