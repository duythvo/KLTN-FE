import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { apiClient } from "@/lib/axios";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { InnovationCoInnovationRequest } from "@/services/innovation.types";

type Option = { id: string; fullName: string; personalId: string; departmentName?: string };
export function CoauthorEditor({ value, onChange, authorId }: {
  value: InnovationCoInnovationRequest[]; onChange: (value: InnovationCoInnovationRequest[]) => void; authorId?: string;
}) {
  const [keyword, setKeyword] = useState("");
  const options = useQuery({ queryKey: ["coauthor-options", keyword.trim()], enabled: keyword.trim().length >= 2,
    queryFn: async () => (await apiClient.get<{ result: Option[] }>("/api/innovations/coauthor-options", { params: { keyword } })).data.result });
  return <section className="space-y-3" aria-label="Đồng tác giả">
    <h2 className="text-base font-semibold text-slate-900">Đồng tác giả</h2>
    <Input aria-label="Tìm đồng tác giả" placeholder="Tìm tài khoản theo tên hoặc mã cán bộ" value={keyword} onChange={e => setKeyword(e.target.value)} />
    {options.isFetching && <p role="status" className="text-sm text-slate-600">Đang tìm…</p>}
    {options.isError && <p role="alert" className="text-sm text-red-700">Không tìm được tài khoản. Hãy thử lại.</p>}
    {keyword.trim().length >= 2 && <ul className="max-h-48 overflow-auto divide-y rounded border border-slate-200">
      {(options.data ?? []).filter(o => o.id !== authorId && !value.some(v => v.userId === o.id)).map(o => <li key={o.id}>
        <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => {
          onChange([...value, { userId: o.id, coInnovatorFullName: o.fullName, coInnovatorDepartmentName: o.departmentName }]); setKeyword("");
        }}>{o.fullName} · {o.personalId}{o.departmentName ? ` · ${o.departmentName}` : ""}</button>
      </li>)}
      {options.isSuccess && !options.data.length && <li className="p-3 text-sm text-slate-600">Không tìm thấy tài khoản.</li>}
    </ul>}
    {value.map((co, index) => <div key={co.userId ?? `external-${index}`} className="flex items-start gap-2 rounded-lg border border-slate-200 p-3">
      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-3">
        <Input aria-label={`Họ tên đồng tác giả ${index + 1}`} placeholder="Họ và tên *" disabled={!!co.userId} value={co.coInnovatorFullName}
          onChange={e => onChange(value.map((v, i) => i === index ? { ...v, coInnovatorFullName: e.target.value } : v))} />
        <Input aria-label={`Đơn vị đồng tác giả ${index + 1}`} placeholder="Đơn vị" disabled={!!co.userId} value={co.coInnovatorDepartmentName ?? ""}
          onChange={e => onChange(value.map((v, i) => i === index ? { ...v, coInnovatorDepartmentName: e.target.value } : v))} />
        <Input aria-label={`Liên hệ đồng tác giả ${index + 1}`} placeholder="Liên hệ" value={co.contactInfo ?? ""}
          onChange={e => onChange(value.map((v, i) => i === index ? { ...v, contactInfo: e.target.value } : v))} />
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label={`Xóa đồng tác giả ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))}><Trash2 className="size-4" /></Button>
    </div>)}
    <Button type="button" variant="outline" onClick={() => onChange([...value, { coInnovatorFullName: "" }])}><Plus className="size-4" />Thêm người ngoài hệ thống</Button>
  </section>;
}
