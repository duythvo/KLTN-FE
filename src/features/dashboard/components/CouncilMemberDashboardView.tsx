import { RefreshButton } from "@/components/common/RefreshButton";
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { apiClient } from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import { hasRole, ROLES } from "@/lib/roleUtils";
import { DataTable, DataTableCard, DataTableToolbar } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatKpiCard } from "./StatKpiCard";
import { ClipboardCheck, ClipboardList, Hourglass, RotateCcw } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { councilApi } from "@/features/councils/api";
import { useMyCouncils } from "@/features/councils/hooks/useCouncils";
import { SchoolVoteDialog } from "@/features/councils/components/SchoolVoteDialog";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import type { CouncilInnovationResponse } from "@/services/council.types";
import type { InnovationStatus } from "@/services/innovation.types";
import { INNOVATION_STATUS_CONFIG as S } from "@/features/innovations/status";

const FACULTY_STATUSES: InnovationStatus[] = [
  "PENDING_KHOA_REVIEW",
  "KHOA_APPROVED",
  "KHOA_REJECTED",
  "PENDING_TRUONG_REVIEW",
  "TRUONG_APPROVED",
  "TRUONG_REJECTED",
  "FINAL_APPROVED",
];
const SCHOOL_STATUSES: InnovationStatus[] = [
  "PENDING_TRUONG_REVIEW",
  "TRUONG_APPROVED",
  "TRUONG_REJECTED",
  "FINAL_APPROVED",
];
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

const needsRescore = (item: CouncilInnovationResponse) => item.ownDeviationStatus === "RESCORE_REQUESTED";

/** Trang chủ của thành viên hội đồng: các hội đồng mình tham gia và việc cần chấm. */
export function CouncilMemberDashboardView() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { roundId, setRoundId, rounds } = useRoundFilter(params.get("roundId"), "");
  const [level, setLevel] = useState(params.get("level") ?? "");
  const [councilPage, setCouncilPage] = useState(Math.max(0, Number(params.get("councilPage")) || 0));
  const [councilId, setCouncilId] = useState(params.get("councilId") ?? "");
  const [page, setPage] = useState(Math.max(0, Number(params.get("page")) || 0));
  const [keyword, setKeyword] = useState(params.get("keyword") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");
  useEffect(() => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries({
          roundId,
          level,
          councilId,
          councilPage: councilPage || "",
          page: page || "",
          keyword,
          status,
        })) {
          if (value) next.set(key, String(value));
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }, [roundId, level, councilId, councilPage, page, keyword, status, setParams]);
  const [selected, setSelected] = useState<CouncilInnovationResponse | null>(null);
  const {
    councils,
    totalPages: councilPages,
    isLoading: loadingCouncils,
    isError: councilError,
    refetch: refreshCouncils,
  } = useMyCouncils({ page: councilPage, size: 20, roundId: roundId || undefined, level: level || undefined });
  const council =
    councils.find((row) => row.id === councilId) ?? councils.find((row) => row.status === "IN_PROGRESS") ?? councils[0];
  const school = council?.reviewCouncilLevel === "TRUONG";
  const statuses = school ? SCHOOL_STATUSES : FACULTY_STATUSES;
  const statusFilter = statuses.includes(status as InnovationStatus) ? status : "";
  const query = useQuery({
    queryKey: ["council-member-innovations", council?.id, page, keyword, statusFilter],
    queryFn: async () =>
      (
        await councilApi.getInnovations(council!.id, {
          page,
          size: 10,
          keyword: keyword || undefined,
          status: statusFilter || undefined,
        })
      ).data.result,
    enabled: !!council,
  });
  // số liệu cá nhân trong hội đồng đang chọn: đếm trên toàn bộ bài (không theo bộ lọc / trang của bảng)
  const mine = useQuery({
    queryKey: ["council-member-innovations", council?.id, "stats"],
    queryFn: async () => (await councilApi.getInnovations(council!.id, { page: 0, size: 100 })).data.result.content,
    enabled: !!council,
  });
  const scorable = (mine.data ?? []).filter((item) => item.isScore && (item.canScore || item.ownScoreId));
  const stats = {
    assigned: scorable.length,
    rescore: scorable.filter(needsRescore).length,
    done: scorable.filter((item) => item.ownScoreId && !needsRescore(item)).length,
  };
  const remaining = stats.assigned - stats.done - stats.rescore;
  // Hội đồng Trường mới chấm điểm như Khoa; chỉ hội đồng Trường đã có phiếu bầu cũ mới hiện biểu quyết
  const voting = school && (query.data?.content ?? []).some((item) => item.schoolVote);
  const open = (item: CouncilInnovationResponse) => {
    if (item.isScore) setSelected(item);
  };
  const complete = useMutation({
    mutationFn: () => councilApi.completeCouncil(council!.id),
    onSuccess: () => {
      for (const key of ["councils", "council-member-innovations", "demo-workflow", "dashboard"])
        cache.invalidateQueries({ queryKey: [key] });
      toast.success(COMMON_UI_MESSAGES.facultyCouncilClosed);
    },
    onError: (error) => toast.error(getErrorMessage(error, COMMON_UI_MESSAGES.councilCloseFailed)),
  });
  return (
    <div className="space-y-5">
      {import.meta.env.VITE_DEMO_MODE === "true" && hasRole(user, "ADMIN") && (
        <DemoWorkflowTools
          onReady={(id) => {
            setRoundId("");
            setLevel("");
            setCouncilPage(0);
            setCouncilId(id);
            setPage(0);
            setSelected(null);
          }}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={roundId || "all"}
          onValueChange={(v) => {
            setRoundId(v === "all" ? "" : v);
            setCouncilId("");
            setCouncilPage(0);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full bg-white sm:w-72" aria-label="Lọc đợt sáng kiến">
            <SelectValue placeholder="Tất cả đợt" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả đợt</SelectItem>
            {rounds.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={level || "all"}
          onValueChange={(v) => {
            setLevel(v === "all" ? "" : v);
            setCouncilId("");
            setCouncilPage(0);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full bg-white sm:w-44" aria-label="Lọc cấp hội đồng">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả cấp</SelectItem>
            <SelectItem value="KHOA">Cấp Khoa</SelectItem>
            <SelectItem value="TRUONG">Cấp Trường</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={council?.id ?? ""}
          onValueChange={(value) => {
            setCouncilId(value);
            setStatus("");
            setPage(0);
            setSelected(null);
          }}
        >
          <SelectTrigger className="w-full bg-white sm:max-w-xl" aria-label="Hội đồng được phân công">
            <SelectValue placeholder="Chọn hội đồng" />
          </SelectTrigger>
          <SelectContent>
            {councils.map((row) => (
              <SelectItem key={row.id} value={row.id}>
                {row.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {councilPages > 1 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={councilPage === 0}
              onClick={() => {
                setCouncilPage((p) => p - 1);
                setCouncilId("");
              }}
            >
              Trước
            </Button>
            <span>
              {councilPage + 1}/{councilPages}
            </span>
            <Button
              variant="outline"
              disabled={councilPage + 1 >= councilPages}
              onClick={() => {
                setCouncilPage((p) => p + 1);
                setCouncilId("");
              }}
            >
              Sau
            </Button>
          </div>
        )}
        <RefreshButton
          onClick={() => {
            refreshCouncils();
            query.refetch();
          }}
        />
        {council && (
          <Button variant="soft" onClick={() => navigate(`/councils/${council.id}`)}>
            Chi tiết hội đồng
          </Button>
        )}
        {council &&
          !school &&
          !["COMPLETED", "CANCELLED"].includes(council.status ?? "") &&
          hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT, ROLES.QUAN_TRI_VIEN_KHOA) && (
            <Button
              disabled={
                complete.isPending ||
                !council.assignedInnovationsCount ||
                !council.progress ||
                council.progress.pending > 0
              }
              onClick={() => complete.mutate()}
            >
              Đóng hội đồng Khoa
            </Button>
          )}
      </div>
      {council && !voting && stats.assigned > 0 && (
        // cùng kiểu thẻ số với trang Dashboard (StatKpiCard): một hàng 4 thẻ, cao vừa nội dung
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatKpiCard
            index={0}
            title="Được giao"
            value={stats.assigned}
            unit="phiếu"
            icon={ClipboardList}
            colorTheme="blue"
          />
          <StatKpiCard
            index={1}
            title="Đã chấm"
            value={stats.done}
            unit="phiếu"
            icon={ClipboardCheck}
            colorTheme="emerald"
            share={stats.assigned ? stats.done / stats.assigned : 0}
            shareLabel="phiếu được giao"
          />
          <StatKpiCard index={2} title="Còn lại" value={remaining} unit="phiếu" icon={Hourglass} colorTheme="slate" />
          <StatKpiCard
            index={3}
            title="Cần chấm lại"
            value={stats.rescore}
            unit="phiếu"
            icon={RotateCcw}
            colorTheme={stats.rescore ? "amber" : "slate"}
          />
        </div>
      )}
      <DataTableCard title={voting ? "Hồ sơ biểu quyết cấp Trường" : "Hồ sơ được phân công"}>
        <DataTableToolbar
          searchValue={keyword}
          onSearchChange={(value) => {
            setKeyword(value);
            setPage(0);
          }}
          searchPlaceholder="Tìm sáng kiến…"
        >
          <Select
            value={statusFilter || "all"}
            onValueChange={(v) => {
              setStatus(v === "all" ? "" : v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-full bg-white sm:w-60" aria-label="Lọc trạng thái sáng kiến">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              {statuses.map((value) => (
                <SelectItem key={value} value={value}>
                  {S[value].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DataTableToolbar>
        <DataTable
          mobileCards
          data={query.data?.content ?? []}
          isLoading={loadingCouncils || query.isLoading}
          isError={query.isError || councilError}
          emptyMessage="Chưa có hồ sơ được phân công"
          onRowClick={(item) => navigate(`/innovations/${item.innovationId || item.id}`)}
          pagination={{
            page,
            pageSize: 10,
            totalElements: query.data?.totalElements ?? 0,
            totalPages: query.data?.totalPages ?? 0,
            onPageChange: setPage,
          }}
          columns={[
            {
              header: "Tên sáng kiến",
              cell: (item) => (
                <div className="space-y-1">
                  <span>{item.innovationName}</span>
                  <InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? 0} />
                </div>
              ),
            },
            { header: "Tác giả", accessorKey: "authorName" },
            {
              header: voting ? "Phiếu biểu quyết" : "Tiến độ chấm",
              cell: (item) =>
                voting
                  ? item.schoolVote
                    ? `${item.schoolVote.yes} đồng ý · ${item.schoolVote.no} không đồng ý · ${item.schoolVote.pending} chưa bỏ phiếu`
                    : "—"
                  : item.isScore
                    ? `${item.scoreCount ?? 0}/${item.eligibleMemberCount ?? 0} thành viên`
                    : "Chỉ theo dõi",
            },
            {
              header: voting ? "Phiếu của tôi" : "Điểm trung bình",
              cell: (item) =>
                voting
                  ? item.schoolVote?.ownVote === true
                    ? "Đồng ý"
                    : item.schoolVote?.ownVote === false
                      ? "Không đồng ý"
                      : "Chưa bỏ phiếu"
                  : item.scoreCount
                    ? item.averageScore?.toFixed(1)
                    : "—",
            },
            {
              header: "Trạng thái",
              cell: (item) => (
                <div className="flex flex-wrap items-center gap-1">
                  <InnovationStatusBadge status={item.status} />
                  {needsRescore(item) && (
                    <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
                      Cần chấm lại
                    </Badge>
                  )}
                </div>
              ),
            },
            {
              header: "Thao tác",
              cell: (item) =>
                item.isScore && (voting || item.canScore || item.ownScoreId) ? (
                  needsRescore(item) && !["COMPLETED", "CANCELLED"].includes(council?.status ?? "") ? (
                    <Button
                      variant="soft"
                      title={item.ownRescoreReason ?? undefined}
                      className="gap-1.5 border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      onClick={(event) => {
                        event.stopPropagation();
                        open(item);
                      }}
                    >
                      <RotateCcw className="h-4 w-4" />
                      Chấm lại
                    </Button>
                  ) : (
                    <Button
                      variant="soft"
                      onClick={(event) => {
                        event.stopPropagation();
                        open(item);
                      }}
                    >
                      {voting
                        ? item.schoolVote?.canVote
                          ? "Biểu quyết"
                          : "Xem phiếu"
                        : ["COMPLETED", "CANCELLED"].includes(council?.status ?? "")
                          ? "Xem phiếu"
                          : item.ownScoreId
                            ? "Xem / Sửa điểm"
                            : "Chấm điểm"}
                    </Button>
                  )
                ) : null,
            },
          ]}
        />
      </DataTableCard>
      {selected &&
        council &&
        (voting ? (
          <SchoolVoteDialog
            councilId={council.id}
            innovationId={selected.innovationId || selected.id}
            name={selected.innovationName}
            onClose={() => setSelected(null)}
          />
        ) : (
          <ScoreDialog
            key={selected.innovationId || selected.id}
            open
            councilId={council.id}
            innovationId={selected.innovationId || selected.id}
            innovationName={selected.innovationName}
            rescoreReason={needsRescore(selected) ? selected.ownRescoreReason : null}
            roundId={council.roundId}
            reviewCouncilLevel={council.reviewCouncilLevel}
            onOpenChange={(open) => {
              if (!open) setSelected(null);
            }}
          />
        ))}
    </div>
  );
}

function DemoWorkflowTools({ onReady }: { onReady: (id: string) => void }) {
  const cache = useQueryClient();
  type State = { schoolReady: boolean; canAdvance: boolean; schoolCouncilId: string };
  const query = useQuery({
    queryKey: ["demo-workflow"],
    queryFn: async () => (await apiClient.get<{ result: State }>("/api/demo/workflow")).data.result,
    refetchInterval: 15_000,
    retry: false,
  });
  const advance = useMutation({
    mutationFn: () => apiClient.post<{ result: State }>("/api/demo/workflow/school"),
    onSuccess: (response) => {
      cache.setQueryData(["demo-workflow"], response.data.result);
      for (const key of ["councils", "council-member-innovations", "innovationRounds", "dashboard"])
        cache.invalidateQueries({ queryKey: [key] });
      onReady(response.data.result.schoolCouncilId);
      toast.success(COMMON_UI_MESSAGES.schoolRoundPrepared);
    },
    onError: (error) => toast.error(getErrorMessage(error, COMMON_UI_MESSAGES.schoolRoundPrepareFailed)),
  });
  if (query.isError)
    return (
      <p role="alert" className="text-sm">
        Không tải được luồng thực hành.{" "}
        <Button variant="outline" onClick={() => query.refetch()}>
          Thử lại
        </Button>
      </p>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4">
      <p className="max-w-2xl text-sm text-slate-700">
        {query.data?.schoolReady
          ? "Vòng Trường đã sẵn sàng. Mỗi hồ sơ đạt có hai phiếu đồng ý mẫu; bạn bỏ phiếu để hoàn tất."
          : "Đợt thực hành: chấm đủ 7 hồ sơ và đóng 3 hội đồng Khoa, sau đó chuẩn bị vòng Trường."}
      </p>
      {query.data?.schoolReady ? (
        <Button variant="soft" onClick={() => onReady(query.data!.schoolCouncilId)}>
          Mở vòng Trường thực hành
        </Button>
      ) : (
        <Button disabled={!query.data?.canAdvance || advance.isPending} onClick={() => advance.mutate()}>
          {advance.isPending ? "Đang chuẩn bị…" : "Chuẩn bị vòng Trường"}
        </Button>
      )}
    </div>
  );
}
