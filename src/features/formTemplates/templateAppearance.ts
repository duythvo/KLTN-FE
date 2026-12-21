import { ClipboardCheck, ClipboardList, FileText, ListChecks } from "lucide-react";

const PALETTE: { iconClassName: string; buttonClassName: string; cardClassName: string }[] = [
  {
    iconClassName: "bg-blue-100 text-[#21409A]",
    buttonClassName: "bg-[#21409A] text-white hover:bg-[#1b347d]",
    cardClassName: "border-blue-200 hover:border-blue-300 hover:bg-blue-50",
  },
  {
    iconClassName: "bg-emerald-100 text-emerald-700",
    buttonClassName: "bg-emerald-700 text-white hover:bg-emerald-800",
    cardClassName: "border-emerald-200 hover:border-emerald-300 hover:bg-emerald-50",
  },
  {
    iconClassName: "bg-amber-100 text-amber-700",
    buttonClassName: "bg-amber-400 text-slate-900 hover:bg-amber-500",
    cardClassName: "border-amber-200 hover:border-amber-300 hover:bg-amber-50",
  },
  {
    iconClassName: "bg-rose-100 text-rose-700",
    buttonClassName: "bg-rose-700 text-white hover:bg-rose-800",
    cardClassName: "border-rose-200 hover:border-rose-300 hover:bg-rose-50",
  },
  {
    iconClassName: "bg-violet-100 text-violet-700",
    buttonClassName: "bg-violet-700 text-white hover:bg-violet-800",
    cardClassName: "border-violet-200 hover:border-violet-300 hover:bg-violet-50",
  },
  {
    iconClassName: "bg-teal-100 text-teal-700",
    buttonClassName: "bg-teal-700 text-white hover:bg-teal-800",
    cardClassName: "border-teal-200 hover:border-teal-300 hover:bg-teal-50",
  },
  {
    iconClassName: "bg-sky-100 text-sky-700",
    buttonClassName: "bg-sky-700 text-white hover:bg-sky-800",
    cardClassName: "border-sky-200 hover:border-sky-300 hover:bg-sky-50",
  },
  {
    iconClassName: "bg-orange-100 text-orange-700",
    buttonClassName: "bg-orange-700 text-white hover:bg-orange-800",
    cardClassName: "border-orange-200 hover:border-orange-300 hover:bg-orange-50",
  },
];

const ICONS: Record<string, typeof FileText> = {
  MAU_1: FileText,
  MAU_2: FileText,
  MAU_3: ListChecks,
  MAU_4: ClipboardList,
  MAU_5: ClipboardCheck,
};

/** Icon và màu của thẻ biểu mẫu theo loại (Mẫu 1, Mẫu 2… có màu cố định). */
export function templateAppearance(type?: string | null) {
  const key = (type ?? "").normalize("NFC").trim().toUpperCase();
  const numberedType = /^MAU_(\d+)$/.exec(key);
  const number = numberedType ? Number(numberedType[1]) : 0;
  let hash = 0;
  for (const character of key) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  const index = Number.isSafeInteger(number) && number > 0 ? (number - 1) % PALETTE.length : hash % PALETTE.length;
  return { ...PALETTE[index], Icon: ICONS[key] ?? FileText };
}
