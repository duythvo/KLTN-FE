import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { InnovationStatisticsResult } from "@/services/innovation.types";

type Faculty = InnovationStatisticsResult["faculties"][number];
type Stage = InnovationStatisticsResult["stages"][number];

export function InnovationDashboardCharts({ data, onFaculty, onStage }: {
  data: InnovationStatisticsResult; onFaculty: (row: Faculty) => void; onStage: (row: Stage) => void;
}) {
  const faculties = data.faculties ?? [];
  const stages = data.stages ?? [];
  const hasStages = stages.some(row => row.count > 0);
  const stageColors: Record<string, string> = { khoa: "#FDB924", truong: "#38a5cf", recognized: "#27845e", "khoa-rejected": "#b64040", "truong-rejected": "#b64040" };
  return <div className="grid gap-5 xl:grid-cols-2">
    <Card>
      <CardHeader><CardTitle className="text-lg">Tiến độ đánh giá theo khoa</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {faculties.length ? <>
          <div style={{ height: Math.max(240, faculties.length * 44 + 55) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={faculties} layout="vertical" margin={{ right: 20, left: 0 }}>
                <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 13 }} />
                <YAxis type="category" dataKey="name" width={155} tick={{ fontSize: 13 }} />
                <Tooltip cursor={{ fill: "#21409a", fillOpacity: 0.06 }} contentStyle={{ borderRadius: 8, borderColor: "#e2e8f0" }} /><Legend />
                {([['passed', 'Đạt', '#27845e'], ['rejected', 'Từ chối', '#b64040'], ['pending', 'Chờ', '#FDB924']] as const).map(([key, name, color], index) =>
                  <Bar key={key} dataKey={key} name={name} stackId="progress" fill={color} maxBarSize={26}
                    isAnimationActive="auto" animationBegin={index * 80} animationDuration={700} animationEasing="ease-out" activeBar={{ stroke: color, strokeWidth: 2, fillOpacity: 0.8 }}>
                    {faculties.map(row => <Cell key={row.id} cursor="pointer" onClick={() => onFaculty(row)} />)}
                  </Bar>)}
              </BarChart>
            </ResponsiveContainer>
          </div>
          {faculties.some(row => row.provisional) && <p className="text-sm text-slate-600">Kết quả của hội đồng chưa đóng là tạm tính.</p>}
          <details className="text-sm"><summary className="cursor-pointer text-[#21409A]">Xem số liệu và danh sách hồ sơ</summary>
            <div className="mt-3 overflow-x-auto"><table className="w-full text-left"><thead><tr><th className="py-2">Khoa</th><th>Đạt</th><th>Từ chối</th><th>Chờ</th></tr></thead>
              <tbody>{faculties.map(row => <tr key={row.id} className="border-t"><td className="py-2"><button type="button" className="text-[#21409A] underline" onClick={() => onFaculty(row)}>{row.name}{row.provisional ? " (tạm tính)" : ""}</button></td><td>{row.passed}</td><td>{row.rejected}</td><td>{row.pending}</td></tr>)}</tbody>
            </table></div>
          </details>
        </> : <p role="status" className="py-16 text-center text-slate-500">Chưa có dữ liệu đánh giá theo khoa.</p>}
      </CardContent>
    </Card>
    <Card>
      <CardHeader><CardTitle className="text-lg">Hồ sơ có chấm điểm theo bước xử lý</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {hasStages ? <>
          <div className="h-[280px]"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={stages} layout="vertical" margin={{ right: 20 }}>
              <CartesianGrid horizontal={false} stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 13 }} />
              <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 13 }} />
              <Tooltip cursor={{ fill: "#21409a", fillOpacity: 0.06 }} contentStyle={{ borderRadius: 8, borderColor: "#e2e8f0" }} /><Bar dataKey="count" name="Hồ sơ" fill="#21409A" maxBarSize={26}
                radius={[0, 5, 5, 0]} isAnimationActive="auto" animationDuration={750} animationEasing="ease-out" activeBar={{ stroke: "#21409A", strokeWidth: 2, fillOpacity: 0.8 }}>
                {stages.map(row => <Cell key={row.key} fill={stageColors[row.key] ?? "#21409A"} cursor="pointer" onClick={() => onStage(row)} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer></div>
          <details className="text-sm"><summary className="cursor-pointer text-[#21409A]">Xem số liệu và danh sách hồ sơ</summary>
            <ul className="mt-3 space-y-2">{stages.map(row => <li key={row.key}><button type="button" className="text-[#21409A] underline" onClick={() => onStage(row)}>{row.label}: {row.count}</button></li>)}</ul>
          </details>
        </> : <p role="status" className="py-16 text-center text-slate-500">Chưa có hồ sơ có chấm điểm đã nộp.</p>}
      </CardContent>
    </Card>
  </div>;
}
