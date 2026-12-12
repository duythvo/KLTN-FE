import { CouncilResultsView } from "@/features/councils/components/CouncilResultsView";
import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Plus, Clock, CheckCircle2, CalendarClock } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { DepartmentSchedulesCard } from "@/features/innovationRounds/components/DepartmentSchedulesCard";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CouncilList } from "@/features/councils/components/CouncilList";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { canCreateCouncil } from "@/lib/roleUtils";

export default function FacultyCouncilsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canCreate = canCreateCouncil(user, "KHOA");
  const [searchParams, setSearchParams] = useSearchParams();
  const { rounds: activeRounds } = useInnovationRounds({ status: "ACTIVE", size: 50, enabled: canCreate });
  const [roundId, setRoundId] = useState<string>();
  const scheduleRound = roundId ?? activeRounds[0]?.id;

  const actionParam = searchParams.get("action");
  const tabParam = searchParams.get("tab");

  useEffect(() => {
    if (actionParam === "create" && canCreate) {
      navigate("/councils/plan?level=KHOA", { replace: true });
    }
  }, [actionParam, navigate, canCreate]);
  const activeTab = tabParam === "results" || tabParam === "schedule" ? tabParam : "list";

  const handleTabChange = (val: string) => {
    const q = new URLSearchParams(searchParams);
    q.set("tab", val);
    q.delete("action");
    setSearchParams(q);
  };

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Hội đồng Thẩm định" },
          { label: "Danh sách Hội đồng Khoa" },
        ]}
        title="Danh sách Hội đồng Khoa"
        actions={canCreate ? (
          <Button
            onClick={() => navigate("/councils/plan?level=KHOA")}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Thành lập hội đồng Khoa
          </Button>
        ) : undefined}
      />

      {/* ── Tabs Navigation ── */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-4">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-xl">
          <TabsTrigger value="list" className="rounded-lg text-xs font-semibold gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#21409A]" />
            Danh sách Hội đồng Khoa
          </TabsTrigger>
          <TabsTrigger value="results" className="rounded-lg text-xs font-semibold gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Kết quả Hội đồng (Đã hoàn thành)
          </TabsTrigger>
          {canCreate && (
            <TabsTrigger value="schedule" className="rounded-lg text-xs font-semibold gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-[#21409A]" />
              Lịch khoa
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="list" className="mt-0">
          <CouncilList
            level="KHOA"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={canCreate ? () => navigate("/councils/plan?level=KHOA") : undefined}
          />
        </TabsContent>

        <TabsContent value="results" className="mt-0">
          <CouncilResultsView level="KHOA" />
        </TabsContent>

        {canCreate && (
          <TabsContent value="schedule" className="mt-0 space-y-3">
            {activeRounds.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Chưa có đợt sáng kiến đang hoạt động.</p>
            ) : (
              <>
                <Select value={scheduleRound} onValueChange={setRoundId}>
                  <SelectTrigger className="w-full max-w-md bg-white" aria-label="Đợt sáng kiến"><SelectValue placeholder="Chọn đợt" /></SelectTrigger>
                  <SelectContent>
                    {activeRounds.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <DepartmentSchedulesCard roundId={scheduleRound} active />
              </>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
