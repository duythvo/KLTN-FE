import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/** Tùy chọn của hộp xác nhận. */
export interface ConfirmOptions {
  /** ≤ 6 words, e.g. "Xác nhận xóa sáng kiến?" */
  title: string;
  /** Đúng một câu (có thể in đậm đối tượng, vd. một cái tên). */
  description?: ReactNode;
  /** Default "Xóa" when destructive, otherwise "Xác nhận". */
  confirmText?: string;
  cancelText?: string;
  /** Nút xác nhận màu đỏ (xóa / không hoàn tác được). Mặc định true. */
  destructive?: boolean;
}

/**
 * Thay window.confirm() bằng Promise (UI_RULES §4).
 *
 *   const [confirm, confirmDialog] = useConfirmDialog();
 *   if (!(await confirm({ title: "Xóa hội đồng?", description: "..." }))) return;
 *   ...
 *   return <>{...}{confirmDialog}</>;
 */
export function useConfirmDialog(): [(options: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    resolver.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  };

  const destructive = options?.destructive ?? true;
  // Bố cục (UI_RULES §4): tiêu đề trên-trái + nút X, đường kẻ, nội dung một câu, nút hành động dưới-phải
  const dialog = (
    <Dialog open={options !== null} onOpenChange={(open) => !open && close(false)}>
      <DialogContent className="gap-0 p-0 sm:max-w-md [&>button:last-child]:top-3.5 [&>button:last-child]:rounded-full [&>button:last-child]:bg-slate-100 [&>button:last-child]:p-1.5">
        <DialogHeader className="border-b border-slate-200 px-5 py-3.5 pr-12 text-left">
          <DialogTitle
            className={destructive ? "text-lg font-semibold text-red-600" : "text-lg font-semibold text-slate-900"}
          >
            {options?.title}
          </DialogTitle>
        </DialogHeader>
        {options?.description && (
          <DialogDescription asChild>
            <div className="px-5 py-4 text-sm leading-relaxed text-slate-700">{options.description}</div>
          </DialogDescription>
        )}
        <DialogFooter className="gap-2 px-5 pb-4 pt-1 sm:gap-2">
          <Button
            variant="ghost"
            className="font-semibold text-[#21409A] hover:bg-blue-50 hover:text-[#21409A]"
            onClick={() => close(false)}
          >
            {options?.cancelText ?? "Hủy"}
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            className="min-w-28 font-semibold"
            onClick={() => close(true)}
          >
            {options?.confirmText ?? (destructive ? "Xóa" : "Xác nhận")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return [confirm, dialog];
}
