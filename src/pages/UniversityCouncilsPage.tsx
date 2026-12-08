import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Plus, Sparkles, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CouncilList } from "@/features/councils/components/CouncilList";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { SchoolFinalResults } from "@/features/councils/components/SchoolFinalResults";
import { canCreateCouncil } from "@/lib/roleUtils";

export default function UniversityCouncilsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canCreate = canCreateCouncil(user, "TRUONG");
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState("list");

  const actionParam = searchParams.get("action");
  const tabParam = searchParams.get("tab");

  useEffect(() => {
    if (actionParam === "create" && canCreate) {
      navigate("/councils/create?level=TRUONG", { replace: true });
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
          { label: "Hội đồng Thẩm định Cấp Trường" },
        ]}
        title="Hội đồng Thẩm định Cấp Trường"
        actions={canCreate ? (
          <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => navigate("/councils/plan?level=TRUONG")}
            className="text-xs gap-1.5 shrink-0 cursor-pointer" title="Chia giảng viên và sáng kiến thành nhiều hội đồng có khối lượng chấm tương đương">
            <Sparkles className="h-4 w-4 text-[#21409A]" />
            Đề xuất chia hội đồng
          </Button>
          <Button
            onClick={() => navigate("/councils/create?level=TRUONG")}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Thành lập hội đồng Trường
          </Button>
          </div>
        ) : undefined}
      />

      {/* ── Tabs Navigation ── */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-4">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-xl">
          <TabsTrigger value="list" className="rounded-lg text-xs font-semibold gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#21409A]" />
            Danh sách Hội đồng Trường
          </TabsTrigger>
          <TabsTrigger value="results" className="rounded-lg text-xs font-semibold gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Kết quả thẩm định chung cuộc
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-0">
          <CouncilList
            level="TRUONG"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={canCreate ? () => navigate("/councils/create?level=TRUONG") : undefined}
          />
        </TabsContent>

        <TabsContent value="results" className="mt-0">
          <SchoolFinalResults />
        </TabsContent>
      </Tabs>
    </div>
  );
}
