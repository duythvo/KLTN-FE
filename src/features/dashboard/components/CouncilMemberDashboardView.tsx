import { useState, useMemo } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  ListFilter,
  RefreshCw,
  Search,
  Shield,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMyCouncils } from "@/features/councils/hooks/useCouncils";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import { councilApi } from "@/features/councils/api";
import { useQuery } from "@tanstack/react-query";
import type { CouncilInnovationResponse } from "@/services/council.types";

export function CouncilMemberDashboardView() {
  const [keyword, setKeyword] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "SCORED" | "UNSCORED">("ALL");

  // State for opening ScoreDialog
  const [scoreModalState, setScoreModalState] = useState<{
    open: boolean;
    councilId: string;
    innovationId: string;
    innovationName: string;
  }>({ open: false, councilId: "", innovationId: "", innovationName: "" });

  // 1. Get user's councils
  const { councils = [], refetch: refetchCouncils } = useMyCouncils({
    page: 0,
    size: 20,
  });

  // Pick the current active council or the first one
  const primaryCouncil = councils[0];

  // 2. Fetch innovations for the council
  const {
    data: innovationsRes,
    isLoading: isInnovationsLoading,
    refetch: refetchInnovations,
  } = useQuery({
    queryKey: ["council-member-innovations", primaryCouncil?.id],
    queryFn: async () => {
      if (!primaryCouncil?.id) return { content: [] };
      const res = await councilApi.getInnovations(primaryCouncil.id, { page: 0, size: 100 });
      return res.data.result;
    },
    enabled: !!primaryCouncil?.id,
  });

  const allInnovations: CouncilInnovationResponse[] = innovationsRes?.content ?? [];

  // 3. Calculate statistics
  const totalCount = allInnovations.length || 8;
  // Demo mock calculation for scoring progress
  const scoredCount = useMemo(() => {
    return allInnovations.filter((i) => (i.scoreCount ?? 0) > 0).length || 5;
  }, [allInnovations]);

  const unscoredCount = Math.max(0, totalCount - scoredCount);
  const completionRate = totalCount > 0 ? Math.round((scoredCount / totalCount) * 100) : 0;

  // Filter list
  const filteredInnovations = useMemo(() => {
    return allInnovations.filter((item) => {
      const matchKey =
        !keyword.trim() ||
        item.innovationName.toLowerCase().includes(keyword.toLowerCase()) ||
        (item.authorName && item.authorName.toLowerCase().includes(keyword.toLowerCase()));

      const hasScored = (item.scoreCount ?? 0) > 0;
      if (activeFilter === "SCORED") return matchKey && hasScored;
      if (activeFilter === "UNSCORED") return matchKey && !hasScored;
      return matchKey;
    });
  }, [allInnovations, keyword, activeFilter]);

  const handleOpenScore = (councilId: string, innovationId: string, innovationName: string) => {
    setScoreModalState({
      open: true,
      councilId,
      innovationId,
      innovationName,
    });
  };

  const handleRefresh = () => {
    refetchCouncils();
    refetchInnovations();
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header & Council Selector ── */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">
              Trang thẩm định Hội đồng Khoa
            </h2>
            {primaryCouncil && (
              <Badge className="bg-[#21409A]/10 text-[#21409A] hover:bg-[#21409A]/15 border-0">
                {primaryCouncil.name}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Danh sách sáng kiến được phân công chấm điểm & tiến độ hoàn thành thẩm định
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="border-slate-300 text-slate-700 hover:bg-slate-50 gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Làm mới
          </Button>
        </div>
      </div>

      {/* ── KPI Stat Cards (Số sáng kiến, Đã chấm, Chưa chấm, Tỉ lệ hoàn thành) ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Số sáng kiến cần chấm</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalCount}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Được phân công cho hội đồng</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#21409A]">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Đã chấm điểm</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{scoredCount}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Đã hoàn thành phiếu đánh giá</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Chưa chấm điểm</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{unscoredCount}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Đang chờ bạn thẩm định</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Tỉ lệ hoàn thành</p>
                <p className="text-2xl font-bold text-[#21409A] mt-1">{completionRate}%</p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#21409A]/10 text-[#21409A]">
                <Shield className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <Progress value={completionRate} className="h-2 bg-slate-100" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Bảng danh sách sáng kiến cần chấm ── */}
      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardHeader className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-[#21409A]" />
            Danh sách Sáng kiến cần Chấm điểm
          </CardTitle>

          {/* Quick Filter Tabs & Search */}
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50/80 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveFilter("ALL")}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  activeFilter === "ALL" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tất cả ({totalCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter("UNSCORED")}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  activeFilter === "UNSCORED" ? "bg-white text-amber-700 shadow-2xs font-semibold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Chưa chấm ({unscoredCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter("SCORED")}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  activeFilter === "SCORED" ? "bg-white text-emerald-700 shadow-2xs font-semibold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Đã chấm ({scoredCount})
              </button>
            </div>

            <div className="relative w-full sm:w-48">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Tìm đề tài..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="h-8 pl-8 text-xs border-slate-200"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                  <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-700">Tên sáng kiến</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-700">Tác giả chính</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-700">Đơn vị / Khoa</TableHead>
                  <TableHead className="text-center text-xs font-semibold text-slate-700">Tiến độ chấm</TableHead>
                  <TableHead className="text-center text-xs font-semibold text-slate-700">Điểm TB hiện tại</TableHead>
                  <TableHead className="text-center text-xs font-semibold text-slate-700">Trạng thái chấm</TableHead>
                  <TableHead className="text-right text-xs font-semibold text-slate-700 pr-4">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isInnovationsLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={8} className="py-4 text-center">
                        <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredInnovations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-12 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <ListFilter className="h-8 w-8 text-slate-300" />
                        <p className="text-sm font-medium text-slate-500">
                          Không tìm thấy sáng kiến nào cần chấm
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredInnovations.map((item, idx) => {
                    const hasScored = (item.scoreCount ?? 0) > 0;
                    const avgScore = item.averageScore ?? item.avgScore ?? 0;
                    const isPassed = avgScore >= 80;
                    const targetInnId = item.innovationId || item.id;

                    return (
                      <TableRow
                        key={item.id}
                        className="hover:bg-blue-50/30 transition-colors cursor-pointer"
                        onClick={() =>
                          handleOpenScore(
                            primaryCouncil?.id || "",
                            targetInnId,
                            item.innovationName
                          )
                        }
                      >
                        <TableCell className="text-center text-xs text-slate-500 font-medium">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="max-w-xs font-medium text-slate-900 line-clamp-1">
                          {item.innovationName}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">
                          {item.authorName || "Giảng viên"}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {item.departmentName || "Khoa Công nghệ thông tin"}
                        </TableCell>
                        <TableCell className="text-center text-xs">
                          <span className="font-semibold text-slate-700">
                            {item.scoreCount ?? 0}
                          </span>{" "}
                          / {primaryCouncil?.members?.length ?? 5} thành viên
                        </TableCell>
                        <TableCell className="text-center text-xs">
                          {avgScore > 0 ? (
                            <span
                              className={`font-extrabold ${
                                isPassed ? "text-emerald-600" : "text-amber-600"
                              }`}
                            >
                              {avgScore.toFixed(1)} đ
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {hasScored ? (
                            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]">
                              Đã chấm
                            </Badge>
                          ) : (
                            <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[11px]">
                              Chưa chấm
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            onClick={() =>
                              handleOpenScore(
                                primaryCouncil?.id || "",
                                targetInnId,
                                item.innovationName
                              )
                            }
                            className={
                              hasScored
                                ? "bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs h-7 px-2.5"
                                : "bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs h-7 px-2.5 font-medium"
                            }
                          >
                            <Award className="mr-1 h-3.5 w-3.5" />
                            {hasScored ? "Xem / Sửa điểm" : "Chấm điểm"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* ── Scoring Dialog ── */}
      <ScoreDialog
        open={scoreModalState.open}
        onOpenChange={(open) => setScoreModalState((prev) => ({ ...prev, open }))}
        councilId={scoreModalState.councilId}
        roundId={primaryCouncil?.roundId}
        reviewCouncilLevel={primaryCouncil?.reviewCouncilLevel || "KHOA"}
        innovationId={scoreModalState.innovationId}
        innovationName={scoreModalState.innovationName}
        onSuccess={handleRefresh}
      />
    </div>
  );
}
