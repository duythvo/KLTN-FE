"use client"

import {
  CircleCheck,
  Info,
  LoaderCircle,
  OctagonX,
  TriangleAlert,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="top-center"
      duration={3500}
      icons={{
        success: <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600" />,
        info: <Info className="h-4 w-4 shrink-0 text-[#21409A]" />,
        warning: <TriangleAlert className="h-4 w-4 shrink-0 text-amber-600" />,
        error: <OctagonX className="h-4 w-4 shrink-0 text-red-600" />,
        loading: <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-[#21409A]" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-white group-[.toaster]:text-slate-900 group-[.toaster]:border-slate-200 group-[.toaster]:shadow-md group-[.toaster]:rounded-xl group-[.toaster]:py-2.5 group-[.toaster]:px-4 group-[.toaster]:flex group-[.toaster]:items-center group-[.toaster]:gap-3 text-left",
          content: "flex flex-col items-start text-left",
          title: "text-left text-sm font-medium text-slate-800",
          description: "text-left text-xs text-slate-500",
          actionButton:
            "group-[.toast]:bg-[#21409A] group-[.toast]:text-white font-medium text-xs",
          cancelButton:
            "group-[.toast]:bg-slate-100 group-[.toast]:text-slate-600 text-xs",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
