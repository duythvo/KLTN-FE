import { useState, useEffect } from "react";
import { useSearchParams, useParams, useNavigate } from "react-router-dom";
import {
  CalendarRange,
  BarChart3,
  ListOrdered,
  FileSpreadsheet,
  ChevronRight,
} from "lucide-react";
import { RoundOverviewTab } from "@/features/innovationRounds/components/RoundOverviewTab";
import { RoundListTab } from "@/features/innovationRounds/components/RoundListTab";
import { RoundCreateWizard } from "@/features/innovationRounds/components/RoundCreateWizard";
import { RoundTemplatesTab } from "@/features/innovationRounds/components/RoundTemplatesTab";
import { RoundDetailModal } from "@/features/innovationRounds/components/RoundDetailModal";
import type { InnovationRoundResponse } from "@/services/innovationRound.types";
import { Badge } from "@/components/ui/badge";

export type RoundTabId = "overview" | "list" | "create" | "templates";

const TAB_CONFIG: Record<
  RoundTabId,
  {
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  overview: {
    title: "Tổng quan Đợt sáng kiến",
    subtitle: "Bảng điều khiển thông tin đợt, dòng thời gian các giai đoạn và thống kê số liệu",
    icon: BarChart3,
  },
  list: {
    title: "Danh sách Đợt sáng kiến",
    subtitle: "Quản lý tất cả các đợt sáng kiến theo năm học, theo dõi trạng thái và tiến độ thẩm định",
    icon: ListOrdered,
  },
  create: {
    title: "Tạo Đợt sáng kiến mới",
    subtitle: "Thiết lập thông tin đợt, quyết định ban hành, tiêu chí 100 điểm và phân chia các giai đoạn",
    icon: CalendarRange,
  },
  templates: {
    title: "Cấu hình Biểu mẫu Đợt sáng kiến",
    subtitle: "Thiết lập các mẫu biểu động, trường thông minh và tài liệu áp dụng cho đợt",
    icon: FileSpreadsheet,
  },
};

export default function InnovationRoundsPage() {
  const { subpage } = useParams<{ subpage?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Read initial tab and roundId from URL (support :subpage and ?tab=)
  const tabCandidate = (subpage || searchParams.get("tab") || "overview") as RoundTabId;
  const validTab: RoundTabId = ["overview", "list", "create", "templates"].includes(tabCandidate)
    ? tabCandidate
    : "overview";

  const [activeTab, setActiveTab] = useState<RoundTabId>(validTab);
  const [selectedRoundId, setSelectedRoundId] = useState<string>(
    searchParams.get("roundId") || ""
  );

  // Editing round state: when editing, navigate to "create" tab with editingRoundId
  const [editingRoundId, setEditingRoundId] = useState<string | null>(
    searchParams.get("editRoundId") || null
  );

  // Sync state when URL params change (e.g. from Sidebar dropdown)
  useEffect(() => {
    setActiveTab(validTab);
  }, [validTab]);

  useEffect(() => {
    const roundIdParam = searchParams.get("roundId");
    if (roundIdParam) {
      setSelectedRoundId(roundIdParam);
    }
    const editRoundIdParam = searchParams.get("editRoundId");
    if (editRoundIdParam) {
      setEditingRoundId(editRoundIdParam);
    } else if (validTab !== "create") {
      setEditingRoundId(null);
    }
  }, [searchParams, validTab]);

  // Helper navigation between tabs
  const handleTabChange = (newTab: RoundTabId, roundId?: string) => {
    setActiveTab(newTab);
    if (newTab !== "create") {
      setEditingRoundId(null);
    }
    const rId = roundId || selectedRoundId;
    const q = new URLSearchParams();
    q.set("tab", newTab);
    if (rId) q.set("roundId", rId);
    navigate(`/innovation-rounds?${q.toString()}`);
  };

  const handleStartEditRound = (round: InnovationRoundResponse | string) => {
    const id = typeof round === "string" ? round : round.id;
    setEditingRoundId(id);
    setSelectedRoundId(id);
    setActiveTab("create");
    const q = new URLSearchParams();
    q.set("tab", "create");
    q.set("roundId", id);
    q.set("editRoundId", id);
    navigate(`/innovation-rounds?${q.toString()}`);
  };

  const handleCancelEdit = () => {
    setEditingRoundId(null);
    const q = new URLSearchParams();
    q.set("tab", "overview");
    if (selectedRoundId) q.set("roundId", selectedRoundId);
    navigate(`/innovation-rounds?${q.toString()}`);
    setActiveTab("overview");
  };

  const handleSelectRoundId = (roundId: string) => {
    setSelectedRoundId(roundId);
    const q = new URLSearchParams(searchParams);
    q.set("roundId", roundId);
    q.set("tab", activeTab);
    if (editingRoundId) q.set("editRoundId", editingRoundId);
    navigate(`/innovation-rounds?${q.toString()}`);
  };

  // Viewing detail modal state (opens modal instead of routing away from list)
  const [viewingDetailRoundId, setViewingDetailRoundId] = useState<string | null>(null);

  const handleViewDetail = (roundId: string) => {
    setViewingDetailRoundId(roundId);
  };

  const handleConfigureTemplates = (roundId: string) => {
    handleTabChange("templates", roundId);
  };

  const baseMeta = TAB_CONFIG[activeTab] || TAB_CONFIG.overview;
  const currentMeta = {
    ...baseMeta,
    title:
      activeTab === "create" && editingRoundId
        ? "Chỉnh sửa Đợt sáng kiến"
        : baseMeta.title,
    subtitle:
      activeTab === "create" && editingRoundId
        ? "Cập nhật thông tin đợt, quyết định pháp lý, thang điểm đánh giá và các giai đoạn"
        : baseMeta.subtitle,
  };
  const ActiveIcon = currentMeta.icon;

  const isFixedViewportTab = activeTab === "list";

  return (
    <div
      className={`mx-auto max-w-7xl flex flex-col ${
        isFixedViewportTab
          ? "h-[calc(100vh-130px)] min-h-[550px] overflow-hidden"
          : "min-h-full overflow-visible pb-10"
      }`}
    >
      {/* ── Page Header Banner with Breadcrumb (Compact 50%) ── */}
      <div className="shrink-0 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-gray-200/80 pb-2 mb-2.5">
        <div>
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-0.5">
            <span>Quản lý Đợt sáng kiến</span>
            <ChevronRight className="h-3 w-3 text-gray-400" />
            <span className="font-semibold text-[#21409A]">{currentMeta.title}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#21409A]/10 text-[#21409A]">
              <ActiveIcon className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-gray-900">
                {currentMeta.title}
              </h1>
              <p className="hidden sm:inline-block text-[11px] text-gray-500">
                — {currentMeta.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="border-blue-200 bg-blue-50 text-[#21409A] font-medium text-[11px] py-0.5">
            Đại học Công nghiệp TP.HCM (IUH)
          </Badge>
        </div>
      </div>

      {/* ── Main Tab Contents ── */}
      <div className={`flex-1 flex flex-col ${isFixedViewportTab ? "min-h-0 overflow-hidden" : "overflow-visible"}`}>
        {activeTab === "overview" && (
          <RoundOverviewTab
            selectedRoundId={selectedRoundId}
            onSelectRoundId={handleSelectRoundId}
            onNavigateToTemplates={handleConfigureTemplates}
            onNavigateToCreate={() => {
              setEditingRoundId(null);
              handleTabChange("create");
            }}
            onEditRound={handleStartEditRound}
          />
        )}

        {activeTab === "list" && (
          <RoundListTab
            onViewDetail={handleViewDetail}
            onEditRound={handleStartEditRound}
            onConfigureTemplates={handleConfigureTemplates}
            onCreateNew={() => {
              setEditingRoundId(null);
              handleTabChange("create");
            }}
          />
        )}

        {activeTab === "create" && (
          <RoundCreateWizard
            editingRoundId={editingRoundId || undefined}
            onSuccess={(savedId) => {
              setEditingRoundId(null);
              const targetId = savedId || editingRoundId || selectedRoundId;
              if (targetId) {
                handleSelectRoundId(targetId);
              }
              handleTabChange("overview", targetId);
            }}
            onCancel={handleCancelEdit}
          />
        )}

        {activeTab === "templates" && (
          <RoundTemplatesTab
            selectedRoundId={selectedRoundId}
            onSelectRoundId={handleSelectRoundId}
            onNavigateToWizard={() => handleTabChange("create")}
          />
        )}
      </div>

      {/* ── Round Detail Modal (Dialog containing full round info) ── */}
      <RoundDetailModal
        roundId={viewingDetailRoundId}
        isOpen={!!viewingDetailRoundId}
        onClose={() => setViewingDetailRoundId(null)}
        onEdit={(round) => {
          setViewingDetailRoundId(null);
          handleStartEditRound(round);
        }}
        onConfigureTemplates={(roundId) => {
          setViewingDetailRoundId(null);
          handleConfigureTemplates(roundId);
        }}
      />
    </div>
  );
}
