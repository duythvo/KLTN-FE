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

export interface ConfirmOptions {
  /** ≤ 6 words, e.g. "Xác nhận xóa sáng kiến?" */
  title: string;
  /** Exactly one sentence. */
  description?: string;
  /** Default "Xóa" when destructive, otherwise "Xác nhận". */
  confirmText?: string;
  cancelText?: string;
  /** Red confirm button (delete / irreversible). Default true. */
  destructive?: boolean;
}

/**
 * Promise-based replacement for window.confirm() (UI_RULES §4).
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
  const dialog = (
    <Dialog open={options !== null} onOpenChange={(open) => !open && close(false)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{options?.title}</DialogTitle>
          {options?.description && <DialogDescription>{options.description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>
            {options?.cancelText ?? "Hủy"}
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={() => close(true)}>
            {options?.confirmText ?? (destructive ? "Xóa" : "Xác nhận")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return [confirm, dialog];
}
