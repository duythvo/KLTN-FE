import { useMyCouncils } from "@/features/councils/hooks/useCouncils";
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
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { InnovationDashboardCharts } from "@/features/dashboard/components/InnovationDashboardCharts";
import { LecturerDashboardView } from "@/features/dashboard/components/LecturerDashboardView";
import { CouncilMemberDashboardView } from "@/features/dashboard/components/CouncilMemberDashboardView";

function Statistics({ global }: { global: boolean }) {
  const navigate = useNavigate();
  const [roundId, setRoundId] = useState("ALL");
  const [departmentId, setDepartmentId] = useState("ALL");
  const { rounds } = useInnovationRounds({ page: 0, size: 100 });
  const { departments } = useAllDepartments();
  const { statistics, isLoading, isError, refetch } = useDashboardStatisticsData({
    scope: global ? "GLOBAL" : "FACULTY", roundId: roundId === "ALL" ? undefined : roundId,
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
  const cards = [["Hồ sơ đã nộp", statistics?.submitted, FileText, "blue"],
    ["Chờ xử lý tại Khoa", statistics?.waitingKhoa, ClipboardCheck, "amber"],
    ["Chờ phiếu Trường", statistics?.waitingTruong, Vote, "cyan"],
    ["Đã công nhận", statistics?.approved, BadgeCheck, "emerald"]] as const;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-3">
      <Select value={roundId} onValueChange={setRoundId}><SelectTrigger className="w-full bg-white sm:w-64" aria-label="Đợt sáng kiến"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="ALL">Tất cả đợt sáng kiến</SelectItem>{rounds.map(round => <SelectItem key={round.id} value={round.id}>{round.name}</SelectItem>)}</SelectContent></Select>
      {global && <Select value={departmentId} onValueChange={setDepartmentId}><SelectTrigger className="w-full bg-white sm:w-64" aria-label="Khoa"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="ALL">Tất cả khoa</SelectItem>{departments.map(department => <SelectItem key={department.id} value={department.id}>{department.departmentName}</SelectItem>)}</SelectContent></Select>}
      <Button variant="outline" onClick={() => refetch()} disabled={isLoading}>Làm mới</Button>
    </div>
    {isError ? <div role="alert" className="rounded-md border p-4">Không thể tải thống kê. <Button variant="outline" onClick={() => refetch()}>Thử lại</Button></div>
      : isLoading ? <p role="status" className="py-10">Đang tải thống kê…</p> : <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([label, value, icon, colorTheme]) => <StatKpiCard key={label} title={label} value={value ?? 0} icon={icon} colorTheme={colorTheme} />)}</div>
        <p className="text-sm text-slate-600">Chỉ theo dõi: {statistics?.trackingOnly ?? 0} hồ sơ không chấm điểm.</p>
        {statistics && <InnovationDashboardCharts data={statistics} onFaculty={row => open("faculty", row.id)} onStage={row => open(row.key)} />}
      </>}
  </div>;
}

export default function DashboardStatisticsPage() {
  const { user } = useAuth();
  const global = hasRole(user, ROLES.QUAN_TRI_VIEN_HE_THONG, ROLES.QUAN_TRI_VIEN_QLKH_HTQT);
  const faculty = hasRole(user, ROLES.TRUONG_KHOA, ROLES.QUAN_TRI_VIEN_KHOA);
  const membership = useMyCouncils({size:1});
  const council = membership.totalElements > 0;
  const [selectedTab, setTab] = useState<string>();
  const tab = selectedTab ?? (global || faculty ? "statistics" : council ? "council" : "personal");
  return <div className="mx-auto max-w-7xl space-y-5 pb-12">
    <PageHeader title="Dashboard sáng kiến" breadcrumbs={[{ label: "Tổng quan" }]} />
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="mb-5">
        {(global || faculty) && <TabsTrigger value="statistics">{global ? "Toàn trường" : "Khoa của tôi"}</TabsTrigger>}
        <TabsTrigger value="personal">Cá nhân</TabsTrigger>
        {council && <TabsTrigger value="council">Hội đồng của tôi</TabsTrigger>}
      </TabsList>
      {(global || faculty) && <TabsContent value="statistics"><Statistics global={global} /></TabsContent>}
      <TabsContent value="personal"><LecturerDashboardView /></TabsContent>
      {council && <TabsContent value="council"><CouncilMemberDashboardView /></TabsContent>}
    </Tabs>
  </div>;
}
