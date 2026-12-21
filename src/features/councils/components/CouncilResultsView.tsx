import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Award, BadgeCheck, Gavel, Percent, Trophy, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableToolbar } from "@/components/common";
import { Pagination } from "@/components/common/Pagination";
import { RefreshButton } from "@/components/common/RefreshButton";
import { SectionHeader } from "@/components/common/SectionHeader";
import { useAuth } from "@/context/AuthContext";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import { isAdmin, isUniversityAdmin } from "@/lib/roleUtils";
import type { ReviewCouncilLevel } from "@/services/council.types";
import { councilApi } from "../api";
import { RoundFilterSelect } from "@/features/innovationRounds/components/RoundFilterSelect";
import { COUNCIL_RESULT } from "@/constants/labels";

const ALL = "ALL";
const PAGE = 10;

/**
 * Kết quả hội đồng (đã đóng) của một cấp: dải số liệu, mỗi hội đồng một thẻ đạt / không đạt, bảng xếp hạng điểm cao trước.
 * Không dùng chung bảng danh sách hội đồng — trang này để đọc kết quả, không để quản lý.
 */
export function CouncilResultsView({ level }: { level: ReviewCouncilLevel }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const global = isAdmin(user) || isUniversityAdmin(user);
  const { roundId, setRoundId, rounds } = useRoundFilter();
  const { departments = [] } = useAllDepartments();
  const [departmentId, setDepartmentId] = useState(ALL);
  const [keyword, setKeyword] = useState("");
  const [result, setResult] = useState<typeof ALL | "PASSED" | "FAILED">(ALL);
  const [page, setPage] = useState(0);

  const query = useQuery({
    queryKey: ["council-results", level, roundId, departmentId, keyword, result, page],
    queryFn: async () =>
      (
        await councilApi.resultsSummary({
          level,
          roundId: roundId === ALL ? undefined : roundId,
          departmentId: departmentId === ALL ? undefined : departmentId,
          keyword: keyword || undefined,
          result: result === ALL ? undefined : result,
          page,
          size: PAGE,
        })
      ).data.result,
    placeholderData: keepPreviousData,
  });
  const councils = query.data?.councils ?? [];
  const pageItems = query.data?.items.content ?? [];
  const total = councils.reduce((n, c) => n + c.innovations, 0);
  const passed = councils.reduce((n, c) => n + c.passed, 0);
  const failed = councils.reduce((n, c) => n + c.failed, 0);
  const rate = passed + failed ? Math.round((passed / (passed + failed)) * 100) : 0;
  const best = query.data?.best;
  const filtered = !!keyword || result !== ALL || departmentId !== ALL;

  const tiles = [
    { label: "Hội đồng đã đóng", value: councils.length, icon: Gavel, tone: "text-[#21409A] bg-blue-50" },
    { label: "Sáng kiến", value: total, icon: Award, tone: "text-slate-700 bg-slate-100" },
    { label: COUNCIL_RESULT.PASSED, value: passed, icon: BadgeCheck, tone: "text-emerald-700 bg-emerald-50" },
    { label: COUNCIL_RESULT.FAILED, value: failed, icon: XCircle, tone: "text-rose-700 bg-rose-50" },
    { label: "Tỉ lệ đạt", value: `${rate}%`, icon: Percent, tone: "text-amber-700 bg-amber-50" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <RoundFilterSelect
          value={roundId}
          rounds={rounds}
          onChange={(v) => {
            setRoundId(v);
            setPage(0);
          }}
        />
        {global && (
          <Select
            value={departmentId}
            onValueChange={(v) => {
              setDepartmentId(v);
              setPage(0);
            }}
          >
            <SelectTrigger aria-label="Khoa" className="h-9 w-full bg-white text-xs sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL} className="text-xs">
                Tất cả khoa
              </SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id} className="text-xs">
                  {d.departmentName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <RefreshButton onClick={() => query.refetch()} refreshing={query.isFetching} className="ml-auto" />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {tiles.map((t) => (
          <Card key={t.label} className="border-slate-200 shadow-xs">
            <CardContent className="flex items-center gap-3 p-4">
              <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${t.tone}`}>
                <t.icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-2xl font-semibold tabular-nums text-slate-900">{t.value}</span>
                <span className="text-xs text-slate-500">{t.label}</span>
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      {query.isError ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Không thể tải kết quả.
        </p>
      ) : !query.isLoading && councils.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Chưa có hội đồng nào đã đóng trong đợt này.
        </p>
      ) : (
        <>
          {best && (
            <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
              <Trophy className="h-4 w-4 shrink-0 text-amber-600" />
              Điểm cao nhất: <b className="truncate">{best.innovationName}</b>
              <span className="ml-auto shrink-0 font-semibold tabular-nums">{best.averageScore?.toFixed(1)} điểm</span>
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {councils.map((c) => {
              const decided = c.passed + c.failed;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate(`/councils/${c.id}`)}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-colors hover:border-[#21409A]/40"
                >
                  <p className="truncate text-sm font-semibold text-slate-900" title={c.name}>
                    {c.name}
                  </p>
                  <div
                    className="flex h-2 overflow-hidden rounded-full bg-slate-100"
                    aria-label={`${c.passed} đạt, ${c.failed} không đạt`}
                  >
                    <div
                      className="bg-emerald-500"
                      style={{ width: `${decided ? (c.passed / c.innovations) * 100 : 0}%` }}
                    />
                    <div
                      className="bg-rose-400"
                      style={{ width: `${decided ? (c.failed / c.innovations) * 100 : 0}%` }}
                    />
                  </div>
                  <p className="flex flex-wrap gap-x-3 text-xs text-slate-600">
                    <span>{c.innovations} bài</span>
                    <span className="text-emerald-700">{c.passed} đạt</span>
                    <span className="text-rose-700">{c.failed} không đạt</span>
                    {c.averageScore != null && (
                      <span className="ml-auto tabular-nums">TB {c.averageScore.toFixed(1)}</span>
                    )}
                  </p>
                </button>
              );
            })}
          </div>

          <Card className="border-slate-200 shadow-xs">
            <CardContent className="space-y-3 p-4">
              <SectionHeader icon={Trophy} title="Xếp hạng sáng kiến" />
              <DataTableToolbar
                searchValue={keyword}
                onSearch={(v: string) => {
                  setKeyword(v);
                  setPage(0);
                }}
                searchPlaceholder="Tìm theo tên sáng kiến, tác giả..."
                hasActiveFilters={filtered}
                onReset={() => {
                  setKeyword("");
                  setResult(ALL);
                  setDepartmentId(ALL);
                  setPage(0);
                }}
                filters={
                  <Select
                    value={result}
                    onValueChange={(v) => {
                      setResult(v as typeof result);
                      setPage(0);
                    }}
                  >
                    <SelectTrigger aria-label="Kết quả" className="h-9 w-40 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>Tất cả kết quả</SelectItem>
                      <SelectItem value="PASSED">{COUNCIL_RESULT.PASSED}</SelectItem>
                      <SelectItem value="FAILED">{COUNCIL_RESULT.FAILED}</SelectItem>
                    </SelectContent>
                  </Select>
                }
                className="border-0 p-0"
              />
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80">
                      <TableHead className="w-12 text-center">#</TableHead>
                      <TableHead>Sáng kiến</TableHead>
                      <TableHead className="hidden md:table-cell">Hội đồng</TableHead>
                      <TableHead className="w-48">Điểm TB</TableHead>
                      {result === ALL && <TableHead className="w-28">Kết quả</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={result === ALL ? 5 : 4} className="py-8 text-center text-sm text-slate-500">
                          Không có sáng kiến phù hợp.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pageItems.map((i, n) => (
                        <TableRow
                          key={`${i.councilId}-${i.innovationId}`}
                          className="cursor-pointer"
                          onClick={() => navigate(`/innovations/${i.innovationId}`)}
                        >
                          <TableCell className="text-center tabular-nums text-slate-500">
                            {page * PAGE + n + 1}
                          </TableCell>
                          <TableCell>
                            <p className="line-clamp-1 font-medium text-slate-900" title={i.innovationName}>
                              {i.innovationName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {[i.authorName, i.departmentName].filter(Boolean).join(" · ")}
                            </p>
                          </TableCell>
                          <TableCell
                            className="hidden max-w-56 truncate text-sm text-slate-600 md:table-cell"
                            title={i.councilName}
                          >
                            {i.councilName}
                          </TableCell>
                          <TableCell>
                            {i.averageScore == null ? (
                              <span className="text-xs text-slate-400">Chỉ theo dõi</span>
                            ) : (
                              <span className="flex items-center gap-2">
                                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                  <span
                                    className={`block h-full rounded-full ${i.passed === false ? "bg-rose-400" : "bg-[#21409A]"}`}
                                    style={{ width: `${Math.min(100, i.averageScore)}%` }}
                                  />
                                </span>
                                <span className="w-10 text-right text-sm font-semibold tabular-nums">
                                  {i.averageScore.toFixed(1)}
                                </span>
                              </span>
                            )}
                          </TableCell>
                          {result === ALL && (
                            <TableCell>
                              {i.passed === true ? (
                                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                                  {COUNCIL_RESULT.PASSED}
                                </Badge>
                              ) : i.passed === false ? (
                                <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">
                                  {COUNCIL_RESULT.FAILED}
                                </Badge>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                page={page}
                pageSize={PAGE}
                totalElements={query.data?.items.totalElements ?? 0}
                totalPages={query.data?.items.totalPages ?? 0}
                onPageChange={setPage}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
