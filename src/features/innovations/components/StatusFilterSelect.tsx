import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { InnovationStatus } from "@/services/innovation.types";
import { statusFilterOptions } from "../status";

/**
 * Bộ lọc trạng thái: mỗi tên trạng thái một lựa chọn — các trạng thái cùng tên ("Chờ Trường duyệt") được gửi chung
 * dạng `status=A,B`. Không hiện gì khi các trạng thái gộp lại chỉ còn một tên (bộ lọc không có tác dụng).
 */
export function StatusFilterSelect({
  statuses,
  value,
  onChange,
}: {
  statuses: InnovationStatus[];
  value: string;
  onChange: (value: string) => void;
}) {
  const options = statusFilterOptions(statuses);
  if (options.length < 2) return null;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-44" aria-label="Trạng thái">
        <SelectValue placeholder="Trạng thái" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL" className="text-xs">
          Tất cả trạng thái
        </SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="text-xs">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
