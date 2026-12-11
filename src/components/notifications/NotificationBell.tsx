import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AlarmClock, AlertTriangle, BadgeCheck, Bell, CalendarCheck2, CheckCheck, FilePen, FileWarning, Flag, RotateCcw, ScanSearch, Shuffle, Undo2 } from "lucide-react";
import { toast } from "sonner";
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
import { notificationApi, priorityOf, type NotificationDto, type NotificationPriority, type NotificationType } from "@/features/notifications/api";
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
  MINUTES_SIGN_REQUESTED: FilePen,
  MINUTES_SIGNED: BadgeCheck,
  MINUTES_REJECTED: FileWarning,
  STAGE_STARTED: Flag,
  MEETING_RESULT: BadgeCheck,
  RERATE_NEEDED: RotateCcw,
  UNIT_RERATED: BadgeCheck,
  RESCORE_REQUESTED: RotateCcw,
  SCORE_DEVIATION_FLAGGED: AlertTriangle,
  SCORING_DEADLINE_SOON: AlarmClock,
  INNOVATION_REASSIGNED: Shuffle,
};

/** Màu theo mức ưu tiên: viền trái + icon (đỏ = làm ngay, vàng = cần xem, xám/xanh = để biết). */
const TONE: Record<NotificationPriority, { bar: string; icon: string; label: string }> = {
  high: { bar: "border-l-rose-500", icon: "text-rose-600", label: "Cần làm ngay" },
  medium: { bar: "border-l-amber-400", icon: "text-amber-600", label: "Cần xem" },
  low: { bar: "border-l-transparent", icon: "text-[#21409A]", label: "" },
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
 * Chuông thông báo trên Header: badge số chưa đọc (cập nhật mỗi 20 giây), danh sách 10 thông báo gần nhất.
 * Thông báo mới bật toast có màu theo mức ưu tiên (priorityOf).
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

  const showToast = (n: NotificationDto) => {
    const priority = priorityOf(n.type);
    const tone = TONE[priority];
    const Icon = ICONS[n.type] ?? Bell;
    toast.custom((id) => (
      <div role="status" className={cn("notify-pop flex w-[22rem] max-w-[calc(100vw-1.5rem)] items-start gap-3 rounded-lg border border-l-4 border-slate-200 bg-white p-3 shadow-lg", tone.bar)}>
        <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", tone.icon)} />
        <div className="min-w-0 flex-1">
          {tone.label && <p className={cn("text-xs font-semibold", tone.icon)}>{tone.label}</p>}
          <p className="text-sm font-semibold leading-snug text-slate-900">{n.title}</p>
          {n.content && <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">{n.content}</p>}
        </div>
        {n.referenceLink && (
          <Button size="sm" variant="outline" className="h-8 shrink-0" onClick={() => { toast.dismiss(id); void open(n); }}>Xem</Button>
        )}
      </div>
    ), { duration: priority === "high" ? 8000 : 5000 });
  };

  // Thông báo mới (số chưa đọc tăng giữa hai lần hỏi): bật toast vài giây, màu theo mức ưu tiên, chuông rung nhẹ.
  // Lần tải đầu chỉ ghi nhận, không bật toast cho thông báo cũ.
  const lastCount = useRef<number | null>(null);
  const seen = useRef(new Set<string>());
  const [ring, setRing] = useState(false);
  useEffect(() => {
    if (unread.data == null) return;
    const prev = lastCount.current;
    lastCount.current = unread.data;
    if (prev == null) {
      void notificationApi.list(0, 10).then((page) => page.items.forEach((n) => seen.current.add(n.id))).catch(() => {});
      return;
    }
    if (unread.data <= prev) return;
    void notificationApi.list(0, 5).then((page) => {
      const fresh = page.items.filter((n) => !n.read && !seen.current.has(n.id));
      fresh.forEach((n) => seen.current.add(n.id));
      if (!fresh.length) return;
      setRing(true);
      window.setTimeout(() => setRing(false), 1200);
      fresh.slice(0, 3).reverse().forEach((n) => showToast(n));
      cache.setQueryData(["notifications", "list"], page);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread.data]);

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
          <Bell className={cn("h-5 w-5", ring && "bell-ring")} />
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
            const tone = TONE[priorityOf(n.type)];
            return (
              <DropdownMenuItem key={n.id} onSelect={() => void open(n)}
                className={cn("flex cursor-pointer items-start gap-2.5 rounded-none border-l-4 px-3 py-2.5", n.read ? "border-l-transparent" : tone.bar, !n.read && "bg-blue-50/70")}>
                <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", n.read ? "text-slate-400" : tone.icon)} />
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
