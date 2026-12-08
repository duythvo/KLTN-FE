import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Plus, Sparkles, Clock, CheckCircle2 } from "lucide-react";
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
  const [activeTab, setActiveTab] = useState("list");

  const actionParam = searchParams.get("action");
  const tabParam = searchParams.get("tab");

  useEffect(() => {
    if (actionParam === "create" && canCreate) {
      navigate("/councils/create?level=KHOA", { replace: true });
    }
    if (tabParam === "results") {
      setActiveTab("results");
    } else {
      setActiveTab("list");
    }
  }, [actionParam, tabParam, navigate, canCreate]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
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
          <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => navigate("/councils/plan?level=KHOA")}
            className="text-xs gap-1.5 shrink-0 cursor-pointer" title="Chia giảng viên và sáng kiến thành nhiều hội đồng có khối lượng chấm tương đương">
            <Sparkles className="h-4 w-4 text-[#21409A]" />
            Đề xuất chia hội đồng
          </Button>
          <Button
            onClick={() => navigate("/councils/create?level=KHOA")}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Thành lập hội đồng Khoa
          </Button>
          </div>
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
        </TabsList>

        <TabsContent value="list" className="mt-0">
          <CouncilList
            level="KHOA"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={canCreate ? () => navigate("/councils/create?level=KHOA") : undefined}
          />
        </TabsContent>

        <TabsContent value="results" className="mt-0">
          <CouncilList
            level="KHOA"
            statusFilter="COMPLETED"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
