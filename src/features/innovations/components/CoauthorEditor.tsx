import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search, Trash2 } from "lucide-react";
import { apiClient } from "@/lib/axios";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { InnovationCoInnovationRequest } from "@/services/innovation.types";

type Option = { id: string; fullName: string; personalId: string; departmentName?: string };

/** Co-authors: pick lecturers from a list (opens on click, narrows as you type) or add people outside the system. */
export function CoauthorEditor({
  value,
  onChange,
  authorId,
}: {
  value: InnovationCoInnovationRequest[];
  onChange: (value: InnovationCoInnovationRequest[]) => void;
  authorId?: string;
}) {
  const [keyword, setKeyword] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // ticked lecturers, added together with one button
  const [picked, setPicked] = useState<Option[]>([]);
  const options = useQuery({
    queryKey: ["coauthor-options", keyword.trim()],
    enabled: open,
    queryFn: async () =>
      (
        await apiClient.get<{ result: Option[] }>("/api/innovations/coauthor-options", {
          params: { keyword: keyword.trim() },
        })
      ).data.result,
    placeholderData: keepPreviousData,
  });
  const choices = (options.data ?? []).filter((o) => o.id !== authorId && !value.some((v) => v.userId === o.id));
  const isPicked = (o: Option) => picked.some((p) => p.id === o.id);
  const toggle = (o: Option) => setPicked((list) => (isPicked(o) ? list.filter((p) => p.id !== o.id) : [...list, o]));
  const addPicked = () => {
    onChange([
      ...value,
      ...picked.map((o) => ({
        userId: o.id,
        coInnovatorFullName: o.fullName,
        coInnovatorDepartmentName: o.departmentName,
      })),
    ]);
    setPicked([]);
    setKeyword("");
    setActive(0);
    setOpen(false);
  };

  return (
    <section className="space-y-3" aria-label="Đồng tác giả">
      <h2 className="text-base font-semibold text-primary">Đồng tác giả</h2>
      {/* stays open while ticking; closes when focus leaves the whole picker */}
      <div
        className="relative"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
        }}
      >
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <Input
          role="combobox"
          aria-expanded={open}
          aria-controls="coauthor-list"
          aria-autocomplete="list"
          aria-label="Tìm giảng viên làm đồng tác giả"
          placeholder="Chọn hoặc tìm giảng viên theo tên, mã cán bộ"
          className="pl-9"
          value={keyword}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setKeyword(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(i + 1, choices.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === " " && open && choices[active] && !keyword) {
              e.preventDefault();
              toggle(choices[active]);
            } else if (e.key === "Enter" && open) {
              e.preventDefault();
              if (picked.length) addPicked();
              else if (choices[active]) toggle(choices[active]);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
        {open && (
          <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
            <ul
              id="coauthor-list"
              role="listbox"
              aria-multiselectable="true"
              className="max-h-64 divide-y overflow-auto"
            >
              {options.isFetching && !options.data && (
                <li role="status" className="p-3 text-sm text-slate-600">
                  Đang tải danh sách…
                </li>
              )}
              {options.isError && (
                <li role="alert" className="p-3 text-sm text-red-700">
                  Không tải được danh sách giảng viên. Hãy thử lại.
                </li>
              )}
              {choices.map((o, i) => (
                <li key={o.id} role="option" aria-selected={isPicked(o)}>
                  {/* mousedown giữ focus ở ô tìm kiếm: nếu không, onBlur ở trên đóng danh sách trước khi click vào dòng kịp chọn */}
                  <label
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-sm ${i === active ? "bg-blue-50" : "hover:bg-slate-50"}`}
                  >
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-[#21409A]"
                      checked={isPicked(o)}
                      onChange={() => toggle(o)}
                      aria-label={`Chọn ${o.fullName}`}
                    />
                    <span className="min-w-0">
                      <span className="font-medium text-slate-900">{o.fullName}</span>
                      <span className="text-slate-500">
                        {" "}
                        · {o.personalId}
                        {o.departmentName ? ` · ${o.departmentName}` : ""}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
              {options.isSuccess && !choices.length && (
                <li className="p-3 text-sm text-slate-600">Không tìm thấy giảng viên phù hợp.</li>
              )}
            </ul>
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-sm text-slate-600">Đã chọn {picked.length}</span>
              <div className="flex items-center gap-2">
                {picked.length > 0 && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setPicked([])}>
                    Bỏ chọn
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  disabled={!picked.length}
                  onClick={addPicked}
                  className="bg-[#21409A] text-white hover:bg-[#1b347d]"
                >
                  <Plus className="size-4" aria-hidden />
                  Thêm {picked.length || ""} giảng viên
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
      {value.map((co, index) => (
        <div
          key={co.userId ?? `external-${index}`}
          className="flex items-start gap-2 rounded-lg border border-slate-200 p-3"
        >
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-3">
            <Input
              aria-label={`Họ tên đồng tác giả ${index + 1}`}
              placeholder="Họ và tên *"
              disabled={!!co.userId}
              value={co.coInnovatorFullName}
              onChange={(e) =>
                onChange(value.map((v, i) => (i === index ? { ...v, coInnovatorFullName: e.target.value } : v)))
              }
            />
            <Input
              aria-label={`Đơn vị đồng tác giả ${index + 1}`}
              placeholder="Đơn vị"
              disabled={!!co.userId}
              value={co.coInnovatorDepartmentName ?? ""}
              onChange={(e) =>
                onChange(value.map((v, i) => (i === index ? { ...v, coInnovatorDepartmentName: e.target.value } : v)))
              }
            />
            <Input
              aria-label={`Liên hệ đồng tác giả ${index + 1}`}
              placeholder="Liên hệ"
              value={co.contactInfo ?? ""}
              onChange={(e) => onChange(value.map((v, i) => (i === index ? { ...v, contactInfo: e.target.value } : v)))}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Xóa đồng tác giả ${index + 1}`}
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="soft" onClick={() => onChange([...value, { coInnovatorFullName: "" }])}>
        <Plus className="size-4" />
        Thêm người ngoài hệ thống
      </Button>
    </section>
  );
}
