import { Loader2 } from "lucide-react"
import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21409A]/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer active:scale-[0.99]",
  {
    variants: {
      variant: {
        default: "bg-[#21409A] text-white hover:bg-[#1a337a] shadow-xs",
        destructive:
          "bg-red-600 text-white hover:bg-red-700 shadow-xs",
        outline:
          "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-2xs",
        secondary:
          "bg-[#FDB924] text-[#1e3a8a] font-semibold hover:bg-[#f5b018] shadow-xs",
        ghost: "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
        // Màu theo chức năng (UI_RULES): soft = việc phụ (Xuất, Tải, Thêm, Sửa, Mẫu…), success = duyệt / kích hoạt,
        // dangerSoft = xoá / gỡ / không duyệt; outline chỉ cho nút trung tính (Huỷ, Đóng, Quay lại, phân trang).
        soft: "border border-blue-200 bg-blue-50 text-[#21409A] hover:bg-blue-100 hover:border-blue-300 shadow-2xs",
        success: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs",
        dangerSoft: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 hover:border-red-300 shadow-2xs",
        link: "text-[#21409A] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 text-sm",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-lg px-6 text-base",
        icon: "h-9 w-9 rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  /** Đang xử lý: hiện vòng xoay, khóa nút (chống bấm hai lần) và báo cho trình đọc màn hình. */
  loading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    if (asChild) {
      return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>{children}</Comp>
    }
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {children}
      </Comp>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
