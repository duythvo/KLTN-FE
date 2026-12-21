/** Lựa chọn và kiểu badge dùng chung cho panel biến v3 (tách khỏi VariablePanel.tsx để fast refresh chạy được). */
import {
  AlignLeft,
  Calendar,
  CircleDot,
  Coins,
  FileText,
  Hash,
  IdCard,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  List,
  Mail,
  PenTool,
  Phone,
  SquareCheck,
  Table2,
  User,
} from "lucide-react";
import type { FieldSchema, MarkerFieldType, V3TextWrap, V3WrapType } from "@/services/formTemplate.types";
import { isChoiceType, isPictureType, TYPE_LABELS } from "./fields";
import { ADMINISTRATIVE_DATE_FORMAT } from "@/features/formTemplates/dateFormats";

/** Pictogram of a "Bố cục với chữ" choice (see WrapPicker). */
export type WrapLayout = "inline" | "square" | "tight" | "topBottom" | "front" | "behind";

/** Lựa chọn bố cục với chữ cho khung ảnh. */
export const WRAP_OPTIONS: { value: V3WrapType; label: string; hint: string; layout: WrapLayout }[] = [
  {
    value: "Inline",
    label: "Cùng dòng với chữ",
    layout: "inline",
    hint: "khung nằm trên dòng như một chữ cái lớn, chữ trước và sau dời theo khung",
  },
  {
    value: "Square",
    label: "Chữ bao quanh",
    layout: "square",
    hint: "chữ chạy hai bên khung; kéo khung đi đâu chữ dạt ra đó",
  },
  { value: "Tight", label: "Chữ bao sát", layout: "tight", hint: "chữ ôm sát mép khung" },
  {
    value: "TopAndBottom",
    label: "Chữ trên và dưới",
    layout: "topBottom",
    hint: "khung chiếm trọn chiều ngang, chữ chỉ ở trên và dưới khung",
  },
  { value: "None", label: "Trước chữ", layout: "front", hint: "khung nằm đè lên chữ, chữ không dời đi" },
];
/** Lựa chọn bố cục với chữ cho biến văn bản. */
export const TEXT_WRAP_OPTIONS: { value: V3TextWrap; label: string; hint: string; layout: WrapLayout }[] = [
  {
    value: "Inline",
    label: "Cùng dòng với chữ",
    layout: "inline",
    hint: "biến nằm trong dòng chữ như chữ bình thường",
  },
  {
    value: "Square",
    label: "Ô nổi – chữ bao quanh",
    layout: "square",
    hint: "biến thành ô nổi kéo đi đâu cũng được, chữ chạy hai bên",
  },
  {
    value: "TopAndBottom",
    label: "Ô nổi – chữ trên và dưới",
    layout: "topBottom",
    hint: "ô nổi chiếm trọn chiều ngang, chữ chỉ ở trên và dưới",
  },
  { value: "None", label: "Ô nổi – trước chữ", layout: "front", hint: "ô nổi đè lên chữ, chữ không dời đi" },
  { value: "Behind", label: "Ô nổi – sau chữ", layout: "behind", hint: "ô nổi nằm dưới chữ, chữ đè lên ô" },
];

const TYPE_ICONS: Record<MarkerFieldType, typeof FileText> = {
  text: FileText,
  textarea: AlignLeft,
  date: Calendar,
  number: Hash,
  currency: Coins,
  tel: Phone,
  email: Mail,
  idNumber: IdCard,
  select: List,
  radio: CircleDot,
  checkbox: SquareCheck,
  signature: PenTool,
  image: ImageIcon,
  table: Table2,
  file: FileText,
  repeat: Layers,
};

/** Nhãn kiểu và màu nhóm dùng chung cho mục danh sách và tiêu đề cấu hình. */
export function fieldBadge(f: FieldSchema): { tag: string; cls: string; Icon: typeof FileText } {
  if (f.smartType === "user_data")
    return { tag: "NGƯỜI DÙNG", cls: "border-rose-300 bg-rose-100 text-rose-800", Icon: User };
  if (f.smartType === "innovation_data")
    return { tag: "SÁNG KIẾN", cls: "border-amber-300 bg-amber-100 text-amber-900", Icon: Lightbulb };
  if (f.smartType) return { tag: "TỰ ĐỘNG", cls: "border-teal-300 bg-teal-100 text-teal-800", Icon: Calendar };
  if (f.type === "date" && f.format === ADMINISTRATIVE_DATE_FORMAT)
    return { tag: "NGÀY HÀNH CHÍNH", cls: "border-blue-300 bg-blue-100 text-blue-800", Icon: Calendar };
  if (f.type === "table") return { tag: "BẢNG", cls: "border-cyan-300 bg-cyan-100 text-cyan-900", Icon: Table2 };
  if (isPictureType(f.type))
    return {
      tag: f.type === "signature" ? "CHỮ KÝ" : "ẢNH",
      cls: "border-emerald-300 bg-emerald-100 text-emerald-800",
      Icon: TYPE_ICONS[f.type],
    };
  if (f.type === "repeat")
    return { tag: "Nhóm lặp lại", cls: "border-green-300 bg-green-100 text-green-900", Icon: Layers };
  if (isChoiceType(f.type) || f.type === "select")
    return { tag: "Ô lựa chọn", cls: "border-amber-300 bg-amber-100 text-amber-900", Icon: TYPE_ICONS[f.type] };
  return {
    tag: TYPE_LABELS[f.type].toUpperCase(),
    cls: "border-blue-300 bg-blue-100 text-blue-800",
    Icon: TYPE_ICONS[f.type],
  };
}
