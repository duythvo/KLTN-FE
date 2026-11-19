import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DataTable, DataTableCard, DataTableToolbar } from "@/components/common";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { useAllInnovations } from "@/features/innovations/hooks/useAllInnovations";
import { INNOVATION_STATUS_OPTIONS } from "@/features/innovations/status";

export function InitiativesTable() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("ALL");
  const { innovations, totalElements, totalPages, isLoading, isError } = useAllInnovations({
    page, size: pageSize, keyword: keyword || undefined, status: status === "ALL" ? undefined : status,
  });

  return (
    <DataTableCard title="Danh sách sáng kiến gần đây" totalCount={totalElements}>
      <DataTableToolbar
        searchValue={keyword}
        onSearch={value => { setKeyword(value); setPage(0); }}
        searchPlaceholder="T?m ki?m s?ng ki?n?"
        onReset={() => { setKeyword(""); setStatus("ALL"); setPage(0); }}
        hasActiveFilters={Boolean(keyword || status !== "ALL")}
        filters={
          <Select value={status} onValueChange={value => { setStatus(value); setPage(0); }}>
            <SelectTrigger aria-label="Trạng thái" className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INNOVATION_STATUS_OPTIONS.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />
      <DataTable mobileCards
        data={innovations}
        isLoading={isLoading}
        isError={isError}
        keyExtractor={item => item.id}
        onRowClick={item => navigate(`/innovations/${item.id}`)}
        columns={[
          { header: "M? SK", accessorKey: "id", className: "font-mono" },
          { header: "Tên sáng kiến", cell: item => <div className="flex flex-col items-start gap-1"><span>{item.innovationName}</span><InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0} /></div> },
          { header: "Ng??i t?o", cell: item => item.createdBy || "?" },
          { header: "Ng?y t?o", cell: item => item.createdAt ? new Date(item.createdAt).toLocaleDateString("vi-VN") : "?" },
          { header: "Trạng thái", cell: item => <InnovationStatusBadge status={item.status} /> },
        ]}
        pagination={{ page, pageSize, totalElements, totalPages, onPageChange: setPage,
          onPageSizeChange: size => { setPageSize(size); setPage(0); } }}
      />
    </DataTableCard>
  );
}
