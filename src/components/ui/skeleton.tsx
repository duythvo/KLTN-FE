import { cn } from "@/lib/utils";

/** shadcn/ui Skeleton: placeholder shape that pulses while content loads. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" className={cn("animate-pulse rounded-md bg-slate-200/70", className)} {...props} />;
}

export { Skeleton };
