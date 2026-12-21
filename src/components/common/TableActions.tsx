import React from "react";
import {
  Eye,
  Pencil,
  Trash2,
  Send,
  FileSpreadsheet,
  Users,
  Lock,
  Unlock,
  LockKeyhole,
  UnlockKeyhole,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Props của nút hành động trong bảng. */
export interface TableActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  title: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}

/**
 * Khung chuẩn cho các nút hành động của dòng bảng; mặc định chặn sự kiện bấm dòng lan lên.
 */
export function TableActions({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-end gap-1", className)} onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  );
}

/**
 * Nút Xem chuẩn (icon Eye) — màu xanh dương riêng.
 */
export function TableViewButton({
  title = "Xem chi tiết",
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { title?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 text-[#21409A] hover:text-[#172b68] hover:bg-blue-50 transition-colors cursor-pointer",
        className,
      )}
      {...props}
    >
      <Eye className="h-4 w-4" />
    </Button>
  );
}

/**
 * Nút Sửa chuẩn (icon Pencil) — màu hổ phách / cam riêng.
 */
export function TableEditButton({
  title = "Chỉnh sửa",
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { title?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 text-amber-600 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      <Pencil className="h-4 w-4" />
    </Button>
  );
}

/**
 * Nút Xóa chuẩn (icon Trash2) — màu đỏ riêng.
 */
export function TableDeleteButton({
  title = "Xóa",
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { title?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

/**
 * Nút Gửi / Nộp chuẩn (icon Send) — màu xanh da trời.
 */
export function TableSendButton({
  title = "Nộp sáng kiến",
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { title?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 text-sky-600 hover:text-sky-700 hover:bg-sky-50 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      <Send className="h-4 w-4" />
    </Button>
  );
}

/**
 * Nút Biểu mẫu chuẩn (icon FileSpreadsheet) — màu chàm.
 */
export function TableTemplateButton({
  title = "Cấu hình biểu mẫu",
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { title?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      <FileSpreadsheet className="h-4 w-4" />
    </Button>
  );
}

/**
 * Nút Người dùng chuẩn (icon Users) — màu xanh mòng két.
 */
export function TableUsersButton({
  title = "Danh sách nhân sự",
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { title?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 text-teal-600 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      <Users className="h-4 w-4" />
    </Button>
  );
}

/**
 * Nút khóa / mở khóa đợt chuẩn.
 */
export function TableToggleButton({
  isOpen,
  title,
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { isOpen: boolean; title?: string }) {
  const defaultTitle = isOpen ? "Đóng đợt" : "Mở lại đợt";
  const resolvedTitle = title || defaultTitle;
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={resolvedTitle}
      aria-label={resolvedTitle}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 transition-colors cursor-pointer",
        isOpen
          ? "text-rose-600 hover:text-rose-700 hover:bg-rose-50"
          : "text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50",
        className,
      )}
      {...props}
    >
      {isOpen ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
    </Button>
  );
}

/**
 * Nút khóa / mở khóa tài khoản chuẩn.
 * - Đang hoạt động (chưa khóa): icon Lock màu hồng/đỏ để khóa.
 * - Đang khóa: icon Unlock màu xanh ngọc để mở khóa.
 */
export function TableLockButton({
  isLocked,
  title,
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { isLocked?: boolean; title?: string }) {
  const defaultTitle = isLocked ? "Mở khóa tài khoản" : "Khóa tài khoản";
  const resolvedTitle = title || defaultTitle;
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={resolvedTitle}
      aria-label={resolvedTitle}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        isLocked
          ? "text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
          : "text-rose-600 hover:text-rose-700 hover:bg-rose-50",
        className,
      )}
      {...props}
    >
      {isLocked ? <UnlockKeyhole className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}
    </Button>
  );
}

/**
 * Nút đặt lại mật khẩu chuẩn (icon KeyRound) — màu tím / chàm.
 */
export function TableKeyButton({
  title = "Cấp lại mật khẩu",
  className,
  onClick,
  ...props
}: Omit<TableActionButtonProps, "title"> & { title?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn(
        "h-8 w-8 p-0 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      <KeyRound className="h-4 w-4" />
    </Button>
  );
}
