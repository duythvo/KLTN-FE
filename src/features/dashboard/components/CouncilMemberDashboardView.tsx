import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { apiClient } from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import { hasRole, ROLES } from "@/lib/roleUtils";
import { DataTable, DataTableCard, DataTableToolbar } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { councilApi } from "@/features/councils/api";
import { useMyCouncils } from "@/features/councils/hooks/useCouncils";
import { SchoolVoteDialog } from "@/features/councils/components/SchoolVoteDialog";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import type { CouncilInnovationResponse } from "@/services/council.types";

export function CouncilMemberDashboardView() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const cache = useQueryClient();
  const [params,setParams]=useSearchParams();
  const [roundId,setRoundId]=useState(params.get("roundId") ?? "");
  const [level,setLevel]=useState(params.get("level") ?? "");
  const [councilPage,setCouncilPage]=useState(Math.max(0,Number(params.get("councilPage")) || 0));
  const {rounds}=useInnovationRounds({size:100});
  const [councilId, setCouncilId] = useState(params.get("councilId") ?? "");
  const [page, setPage] = useState(Math.max(0,Number(params.get("page")) || 0));
  const [keyword, setKeyword] = useState(params.get("keyword") ?? "");
  useEffect(() => {
    setParams(previous => {const next=new URLSearchParams(previous);
      for (const [key,value] of Object.entries({roundId,level,councilId,councilPage:councilPage || "",page:page || "",keyword})) {if(value)next.set(key,String(value));else next.delete(key);}
      return next;
    },{replace:true});
  },[roundId,level,councilId,councilPage,page,keyword,setParams]);
  const [selected, setSelected] = useState<CouncilInnovationResponse | null>(null);
  const { councils, totalPages:councilPages, isLoading: loadingCouncils, isError: councilError, refetch: refreshCouncils } = useMyCouncils({ page: councilPage, size: 20, roundId:roundId || undefined,level:level || undefined });
  const council = councils.find(row => row.id === councilId)
    ?? councils.find(row => row.status === "IN_PROGRESS") ?? councils[0];
  const school = council?.reviewCouncilLevel === "TRUONG";
  const query = useQuery({ queryKey: ["council-member-innovations", council?.id, page, keyword],
    queryFn: async () => (await councilApi.getInnovations(council!.id, { page, size: 10, keyword: keyword || undefined })).data.result,
    enabled: !!council });
  const open = (item: CouncilInnovationResponse) => { if (item.isScore) setSelected(item); };
  const complete = useMutation({ mutationFn: () => councilApi.completeCouncil(council!.id),
    onSuccess: () => {
      for (const key of ["councils", "council-member-innovations", "demo-workflow", "dashboard"]) cache.invalidateQueries({ queryKey: [key] });
      toast.success("Đã đóng hội đồng Khoa.");
    },
    onError: error => toast.error(isAxiosError(error) ? error.response?.data?.message || "Không thể đóng hội đồng." : "Không thể đóng hội đồng."),
  });
  return <div className="space-y-5">
    {import.meta.env.VITE_DEMO_MODE === "true" && hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG) && <DemoWorkflowTools onReady={id => { setRoundId("");setLevel("");setCouncilPage(0);setCouncilId(id); setPage(0); setSelected(null); }} />}
    <div className="flex flex-wrap items-center gap-3">
      <Select value={roundId || "all"} onValueChange={v => {setRoundId(v === "all" ? "":v);setCouncilId("");setCouncilPage(0);setPage(0);}}><SelectTrigger className="w-full bg-white sm:w-72" aria-label="Lọc đợt sáng kiến"><SelectValue placeholder="Tất cả đợt" /></SelectTrigger><SelectContent><SelectItem value="all">Tất cả đợt</SelectItem>{rounds.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select>
      <Select value={level || "all"} onValueChange={v => {setLevel(v === "all" ? "":v);setCouncilId("");setCouncilPage(0);setPage(0);}}><SelectTrigger className="w-full bg-white sm:w-44" aria-label="Lọc cấp hội đồng"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tất cả cấp</SelectItem><SelectItem value="KHOA">Cấp Khoa</SelectItem><SelectItem value="TRUONG">Cấp Trường</SelectItem></SelectContent></Select>
      <Select value={council?.id ?? ""} onValueChange={value => { setCouncilId(value); setPage(0); setSelected(null); }}>
        <SelectTrigger className="w-full bg-white sm:max-w-xl" aria-label="Hội đồng được phân công"><SelectValue placeholder="Chọn hội đồng" /></SelectTrigger>
        <SelectContent>{councils.map(row => <SelectItem key={row.id} value={row.id}>{row.name}</SelectItem>)}</SelectContent>
      </Select>
      {councilPages > 1 && <div className="flex items-center gap-2"><Button variant="outline" disabled={councilPage===0} onClick={() => {setCouncilPage(p=>p-1);setCouncilId("");}}>Trước</Button><span>{councilPage+1}/{councilPages}</span><Button variant="outline" disabled={councilPage+1>=councilPages} onClick={() => {setCouncilPage(p=>p+1);setCouncilId("");}}>Sau</Button></div>}
      <Button variant="outline" onClick={() => { refreshCouncils(); query.refetch(); }}>Làm mới</Button>
      {council && <Button variant="outline" onClick={() => navigate(`/councils/${council.id}`)}>Chi tiết hội đồng</Button>}
      {council && !school && !["COMPLETED", "CANCELLED"].includes(council.status ?? "") && hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG, ROLES.QUAN_TRI_VIEN_QLKH_HTQT, ROLES.QUAN_TRI_VIEN_KHOA, ROLES.TRUONG_KHOA)
        && <Button disabled={complete.isPending || !council.assignedInnovationsCount || !council.progress || council.progress.pending > 0} onClick={() => complete.mutate()}>Đóng hội đồng Khoa</Button>}
    </div>
    {council?.progress && <p className="text-sm text-slate-700">
      {school ? "Đã công nhận" : "Đạt"}: {council.progress.passed} · Từ chối: {council.progress.rejected} · Chờ xử lý: {council.progress.pending}
      {council.progress.trackingOnly > 0 ? ` · Chỉ theo dõi: ${council.progress.trackingOnly}` : ""}
    </p>}
    <DataTableCard title={school ? "Hồ sơ biểu quyết cấp Trường" : "Hồ sơ được phân công"}>
      <DataTableToolbar searchValue={keyword} onSearchChange={value => { setKeyword(value); setPage(0); }} searchPlaceholder="Tìm sáng kiến…" />
      <DataTable mobileCards data={query.data?.content ?? []} isLoading={loadingCouncils || query.isLoading} isError={query.isError || councilError}
        emptyMessage="Chưa có hồ sơ được phân công" onRowClick={item => navigate(`/innovations/${item.innovationId || item.id}`)}
        pagination={{ page, pageSize: 10, totalElements: query.data?.totalElements ?? 0, totalPages: query.data?.totalPages ?? 0, onPageChange: setPage }}
        columns={[
          { header: "Tên sáng kiến", cell: item => <div className="space-y-1"><span>{item.innovationName}</span><InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? 0} /></div> },
          { header: "Tác giả", accessorKey: "authorName" },
          { header: school ? "Phiếu biểu quyết" : "Tiến độ chấm", cell: item => school
            ? item.schoolVote ? `${item.schoolVote.yes} đồng ý · ${item.schoolVote.no} không đồng ý · ${item.schoolVote.pending} chưa bỏ phiếu` : "—"
            : item.isScore ? `${item.scoreCount ?? 0}/${item.eligibleMemberCount ?? 0} thành viên` : "Chỉ theo dõi" },
          { header: school ? "Phiếu của tôi" : "Điểm trung bình", cell: item => school
            ? item.schoolVote?.ownVote === true ? "Đồng ý" : item.schoolVote?.ownVote === false ? "Không đồng ý" : "Chưa bỏ phiếu"
            : item.scoreCount ? item.averageScore?.toFixed(1) : "—" },
          { header: "Trạng thái", cell: item => <InnovationStatusBadge status={item.status} /> },
          { header: "Thao tác", cell: item => item.isScore && (school || item.canScore || item.ownScoreId) ? <Button variant="outline" onClick={event => {event.stopPropagation();open(item);}}>{school ? item.schoolVote?.canVote ? "Biểu quyết" : "Xem phiếu" : ["COMPLETED","CANCELLED"].includes(council?.status ?? "") ? "Xem phiếu" : item.ownScoreId ? "Xem / Sửa điểm" : "Chấm điểm"}</Button> : null },
        ]} />
    </DataTableCard>
    {selected && council && (school
      ? <SchoolVoteDialog councilId={council.id} innovationId={selected.innovationId || selected.id} name={selected.innovationName} onClose={() => setSelected(null)} />
      : <ScoreDialog key={selected.innovationId || selected.id} open councilId={council.id} innovationId={selected.innovationId || selected.id} innovationName={selected.innovationName}
        roundId={council.roundId} reviewCouncilLevel={council.reviewCouncilLevel} onOpenChange={open => { if (!open) setSelected(null); }} />)}
  </div>;
}

function DemoWorkflowTools({ onReady }: { onReady: (id: string) => void }) {
  const cache = useQueryClient();
  type State = { schoolReady: boolean; canAdvance: boolean; schoolCouncilId: string };
  const query = useQuery({ queryKey: ["demo-workflow"], queryFn: async () => (await apiClient.get<{ result: State }>("/api/demo/workflow")).data.result,
    refetchInterval: 5000, retry: false });
  const advance = useMutation({ mutationFn: () => apiClient.post<{ result: State }>("/api/demo/workflow/school"),
    onSuccess: response => {
      cache.setQueryData(["demo-workflow"], response.data.result);
      for (const key of ["councils", "council-member-innovations", "innovationRounds", "dashboard"]) cache.invalidateQueries({ queryKey: [key] });
      onReady(response.data.result.schoolCouncilId);
      toast.success("Đã chuẩn bị vòng Trường và hai phiếu đồng ý mẫu cho mỗi hồ sơ đạt.");
    },
    onError: error => toast.error(isAxiosError(error) ? error.response?.data?.message || "Không thể chuẩn bị vòng Trường." : "Không thể chuẩn bị vòng Trường."),
  });
  if (query.isError) return <p role="alert" className="text-sm">Không tải được luồng thực hành. <Button variant="outline" onClick={() => query.refetch()}>Thử lại</Button></p>;
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4">
    <p className="max-w-2xl text-sm text-slate-700">{query.data?.schoolReady
      ? "Vòng Trường đã sẵn sàng. Mỗi hồ sơ đạt có hai phiếu đồng ý mẫu; bạn bỏ phiếu để hoàn tất."
      : "Đợt thực hành: chấm đủ 7 hồ sơ và đóng 3 hội đồng Khoa, sau đó chuẩn bị vòng Trường."}</p>
    {query.data?.schoolReady
      ? <Button variant="outline" onClick={() => onReady(query.data!.schoolCouncilId)}>Mở vòng Trường thực hành</Button>
      : <Button disabled={!query.data?.canAdvance || advance.isPending} onClick={() => advance.mutate()}>{advance.isPending ? "Đang chuẩn bị…" : "Chuẩn bị vòng Trường"}</Button>}
  </div>;
}
