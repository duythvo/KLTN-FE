import { RefreshButton } from "@/components/common/RefreshButton";
import { pageHeading } from "@/constants/navigation";
import { useCouncils, useMyCouncils } from "@/features/councils/hooks/useCouncils";
import { useQuery } from "@tanstack/react-query";
import { innovationApi } from "@/features/innovations/api";
import { unitSignatureApi } from "@/features/unitSignatures/api";
import { recognitionApi } from "@/features/recognition/api";
import { TodoPanel, type TodoItem } from "@/features/dashboard/components/TodoPanel";
import { RoundFilterSelect } from "@/features/innovationRounds/components/RoundFilterSelect";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BadgeCheck, ClipboardCheck, FileText, Vote } from "lucide-react";
import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { hasRole, ROLES } from "@/lib/roleUtils";
import { useDashboardStatisticsData } from "@/features/dashboard/hooks/useDashboardStatisticsData";
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { INNOVATION_STATUS_CONFIG as STATUS } from "@/features/innovations/status";
import { InnovationDashboardCharts } from "@/features/dashboard/components/InnovationDashboardCharts";
import { LecturerDashboardView } from "@/features/dashboard/components/LecturerDashboardView";
import { CouncilMemberDashboardView } from "@/features/dashboard/components/CouncilMemberDashboardView";
import { CurrentRoundBanner } from "@/features/dashboard/components/CurrentRoundBanner";

/** Việc đang chờ QTV khoa / QLKH — đếm bằng totalElements của trang 1 phần tử, không tải danh sách. */
function AdminTodo({ global }: { global: boolean }) {
  const stageCounts = useQuery({
    queryKey: ["dashboard-todo", "stage-counts", global],
    queryFn: async () =>
      (await (global ? innovationApi.getSchoolStageCounts() : innovationApi.getDepartmentStageCounts())).data.result ??
      {},
  });
  const signatures = useQuery({
    queryKey: ["unit-signatures", "dashboard-todo"],
    enabled: !global,
    queryFn: async () => (await unitSignatureApi.list(false, undefined, undefined, 0, 1)).totalElements,
  });
  const recognition = useQuery({
    queryKey: ["recognition", "dashboard-todo"],
    enabled: global,
    queryFn: async () => (await recognitionApi.pending(undefined, undefined, 0, 1)).totalElements,
  });
  const councils = useCouncils({ level: global ? "TRUONG" : "KHOA", status: "IN_PROGRESS", size: 1 });
  const items: TodoItem[] = global
    ? [
        {
          label: `Sáng kiến ${STATUS.PENDING_TRUONG_REVIEW.label.toLowerCase()}`,
          count: stageCounts.data?.["truong-pending"],
          to: "/admin/innovations?stage=truong-pending",
        },
        {
          label: `Sáng kiến ${STATUS.TRUONG_APPROVED.label.toLowerCase()}`,
          count: recognition.data,
          to: "/innovation-rounds/recognition",
        },
        {
          label: "Hội đồng Trường đang chấm",
          count: councils.isLoading ? undefined : councils.totalElements,
          to: "/university/councils",
        },
      ]
    : [
        {
          label: `Sáng kiến ${STATUS.PENDING_KHOA_REVIEW.label.toLowerCase()}`,
          count: stageCounts.data?.["khoa-pending"],
          to: "/faculty/innovations?stage=khoa-pending",
        },
        { label: "Mẫu 2 chờ ký", count: signatures.data, to: "/faculty/signatures" },
        {
          label: "Hội đồng Khoa đang chấm",
          count: councils.isLoading ? undefined : councils.totalElements,
          to: "/faculty/councils",
        },
      ];
  return <TodoPanel items={items} />;
}

function Statistics({ global }: { global: boolean }) {
  const navigate = useNavigate();
  const { roundId, setRoundId, rounds } = useRoundFilter();
  const [departmentId, setDepartmentId] = useState("ALL");
  const { departments } = useAllDepartments();
  const { statistics, isLoading, isFetching, isError, refetch } = useDashboardStatisticsData({
    scope: global ? "GLOBAL" : "FACULTY",
    roundId: roundId === "ALL" ? undefined : roundId,
    departmentId: global && departmentId !== "ALL" ? departmentId : undefined,
  });
  const open = (stage?: string, faculty?: string) => {
    const params = new URLSearchParams();
    if (roundId !== "ALL") params.set("roundId", roundId);
    const selected = faculty || departmentId;
    if (global && selected !== "ALL") params.set("departmentId", selected);
    if (stage) params.set("status", `STAGE_${stage}`);
    navigate(`${global ? "/admin/innovations" : "/faculty/innovations"}?${params}`);
  };
  const submitted = statistics?.submitted ?? 0;
  const scoredTotal = (statistics?.stages ?? []).reduce((sum, stage) => sum + stage.count, 0);
  const share = (value?: number) => (scoredTotal > 0 ? (value ?? 0) / scoredTotal : 0);
  const cards = [
    { label: "Tổng hồ sơ", value: submitted, icon: FileText, color: "blue", stage: undefined },
    {
      label: STATUS.PENDING_KHOA_REVIEW.label,
      value: statistics?.waitingKhoa ?? 0,
      icon: ClipboardCheck,
      color: "amber",
      share: share(statistics?.waitingKhoa),
      stage: "khoa",
    },
    {
      label: STATUS.PENDING_TRUONG_REVIEW.label,
      value: statistics?.waitingTruong ?? 0,
      icon: Vote,
      color: "cyan",
      share: share(statistics?.waitingTruong),
      stage: "truong",
    },
    {
      label: STATUS.FINAL_APPROVED.label,
      value: statistics?.approved ?? 0,
      icon: BadgeCheck,
      color: "emerald",
      share: share(statistics?.approved),
      stage: "recognized",
    },
  ] as const;
  return (
    <div className="space-y-5">
      <AdminTodo global={global} />
      <div className="flex flex-wrap items-center gap-3">
        <RoundFilterSelect value={roundId} rounds={rounds} onChange={setRoundId} />
        {global && (
          <Select value={departmentId} onValueChange={setDepartmentId}>
            <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-48" aria-label="Khoa">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả khoa</SelectItem>
              {departments.map((department) => (
                <SelectItem key={department.id} value={department.id}>
                  {department.departmentName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <RefreshButton onClick={() => refetch()} refreshing={isFetching} />
      </div>
      {isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Không thể tải thống kê. Kiểm tra kết nối rồi thử lại.
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Thử lại
          </Button>
        </div>
      ) : isLoading ? (
        <DashboardSkeleton />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card, index) => (
              <StatKpiCard
                key={card.label}
                index={index}
                title={card.label}
                value={card.value}
                icon={card.icon}
                colorTheme={card.color}
                onClick={() => open(card.stage)}
                share={"share" in card ? card.share : undefined}
                shareLabel={"share" in card ? "hồ sơ chấm điểm" : undefined}
                subtitle={"share" in card ? undefined : `${statistics?.trackingOnly ?? 0} hồ sơ không chấm điểm`}
              />
            ))}
          </div>
          {statistics && (
            <InnovationDashboardCharts
              data={statistics}
              showFaculties={global}
              onFaculty={(row) => open("faculty", row.id)}
              onStage={(row) => open(row.key)}
            />
          )}
        </>
      )}
    </div>
  );
}

function CouncilTodo() {
  const active = useMyCouncils({ status: "IN_PROGRESS", size: 1 });
  return (
    <TodoPanel
      items={[
        {
          label: "Hội đồng đang chấm",
          count: active.isLoading ? undefined : active.totalElements,
          to: "/council/scoring",
        },
      ]}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Đang tải thống kê" className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[132px] animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="h-[330px] animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
        <div className="h-[330px] animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
        <div className="h-[330px] animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
      </div>
    </div>
  );
}

/** Trang thống kê theo phạm vi của người xem. */
export default function DashboardStatisticsPage() {
  const { user } = useAuth();
  const global = hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT);
  const faculty = hasRole(user, ROLES.QUAN_TRI_VIEN_KHOA);
  const membership = useMyCouncils({ size: 1 });
  const council = membership.totalElements > 0;
  const [selectedTab, setTab] = useState<string>();
  const tab = selectedTab ?? (global || faculty ? "statistics" : council ? "council" : "personal");
  // chỉ có một tab (giảng viên thường) thì không vẽ thanh tab
  const tabCount = 1 + Number(global || faculty) + Number(council);
  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-12">
      <PageHeader {...pageHeading("dashboard")} />
      {/* tab vai trò ở đầu trang: chọn góc nhìn trước, khối đợt / giai đoạn đi theo bên dưới */}
      <Tabs value={tab} onValueChange={setTab} className="space-y-5">
        <TabsList className={tabCount > 1 ? "" : "hidden"}>
          {(global || faculty) && (
            <TabsTrigger value="statistics">{global ? "Toàn trường" : "Khoa của tôi"}</TabsTrigger>
          )}
          <TabsTrigger value="personal">Cá nhân</TabsTrigger>
          {council && <TabsTrigger value="council">Hội đồng của tôi</TabsTrigger>}
        </TabsList>
        <CurrentRoundBanner />
        {(global || faculty) && (
          <TabsContent value="statistics">
            <Statistics global={global} />
          </TabsContent>
        )}
        <TabsContent value="personal">
          <LecturerDashboardView />
        </TabsContent>
        {council && (
          <TabsContent value="council" className="space-y-5">
            <CouncilTodo />
            <CouncilMemberDashboardView />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
