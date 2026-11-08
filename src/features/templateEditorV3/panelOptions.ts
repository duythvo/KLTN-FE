/** Options and badge styling shared by the v3 variable panel (kept out of VariablePanel.tsx for fast refresh). */
import {
  AlignLeft, Calendar, CircleDot, Coins, FileText, Hash, IdCard, Image as ImageIcon, Lightbulb, List, Mail, PenTool, Phone, Sparkles, SquareCheck, Table2, User,
} from "lucide-react";
import type { FieldSchema, MarkerFieldType, V3TextWrap, V3WrapType } from "@/services/formTemplate.types";
import { isChoiceType, isPictureType, TYPE_LABELS } from "./fields";

export const WRAP_OPTIONS: { value: V3WrapType; label: string }[] = [
  { value: "Inline", label: "Cùng dòng với chữ" },
  { value: "Square", label: "Bao quanh (vuông)" },
  { value: "Tight", label: "Bao sát" },
  { value: "TopAndBottom", label: "Trên và dưới" },
  { value: "None", label: "Trước/sau chữ (không bao)" },
];
export const TEXT_WRAP_OPTIONS: { value: V3TextWrap; label: string }[] = [
  { value: "Inline", label: "Cùng dòng với chữ" },
  { value: "Square", label: "Ô nổi – bao quanh (vuông)" },
  { value: "TopAndBottom", label: "Ô nổi – trên và dưới" },
  { value: "None", label: "Ô nổi – trước chữ" },
  { value: "Behind", label: "Ô nổi – sau chữ" },
];

const TYPE_ICONS: Record<MarkerFieldType, typeof FileText> = {
  text: FileText, textarea: AlignLeft, date: Calendar, number: Hash, currency: Coins, tel: Phone, email: Mail, idNumber: IdCard,
  select: List, radio: CircleDot, checkbox: SquareCheck, signature: PenTool, image: ImageIcon, table: Table2, file: FileText,
};

/** Tag, colours and icon of a variable, matching its badge in the document (see fields.ts badgeCss). */
export function fieldBadge(f: FieldSchema): { tag: string; cls: string; Icon: typeof FileText } {
  if (f.smartType === "user_data") return { tag: "NGƯỜI DÙNG", cls: "border-rose-200 bg-rose-50 text-rose-700", Icon: User };
  if (f.smartType === "innovation_data") return { tag: "SÁNG KIẾN", cls: "border-amber-200 bg-amber-50 text-amber-700", Icon: Lightbulb };
  if (f.smartType) return { tag: "TỰ ĐỘNG", cls: "border-teal-200 bg-teal-50 text-teal-700", Icon: Sparkles };
  if (f.type === "table") return { tag: "BẢNG", cls: "border-cyan-200 bg-cyan-50 text-cyan-800", Icon: Table2 };
  if (isPictureType(f.type)) return { tag: f.type === "signature" ? "CHỮ KÝ" : "ẢNH", cls: "border-emerald-200 bg-emerald-50 text-emerald-700", Icon: TYPE_ICONS[f.type] };
  if (isChoiceType(f.type) || f.type === "select") return { tag: "LỰA CHỌN", cls: "border-violet-200 bg-violet-50 text-violet-700", Icon: TYPE_ICONS[f.type] };
  return { tag: TYPE_LABELS[f.type].toUpperCase(), cls: "border-blue-200 bg-blue-50 text-blue-700", Icon: TYPE_ICONS[f.type] };
}

