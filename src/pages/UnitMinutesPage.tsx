import { useState } from "react";
import { pageCrumbs, pageTitle } from "@/constants/navigation";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, FileText, Loader2 } from "lucide-react";
import { DataTableCard } from "@/components/common/DataTableCard";
import { DataTable, type ColumnDef } from "@/components/common/DataTable";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import { RoundFilterSelect } from "@/features/innovationRounds/components/RoundFilterSelect";
import { isUniversityAdmin } from "@/lib/roleUtils";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { formTemplateApi } from "@/features/formTemplates/api";
import { DynamicTemplateForm } from "@/features/formTemplates/components/DynamicTemplateForm";
import { saveDownload } from "@/features/formTemplates/download";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { documentBlob, unitMinutesApi, type UnitMinutes } from "@/features/unitMinutes/api";
import { getErrorMessage } from "@/lib/utils";

interface NewMinutes {
  roundId: string;
  academicYear?: string;
  innovationIds: string[];
  departmentName?: string;
}

const today = () => new Date().toLocaleDateString("en-CA");
const viDateTime = (iso: string) => new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

/** Xem PDF (tab mới, như hồ sơ sáng kiến), tải Word / PDF — cho biên bản vừa lập và các biên bản đã lưu. */
function DocumentActions({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState<"view" | "docx" | "pdf" | null>(null);
  const view = async () => {
    const tab = window.open("", "_blank"); // mở trước khi tải, nếu không trình duyệt chặn cửa sổ bật lên
    if (!tab) {
      toast.error("Trình duyệt đã chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên để xem PDF.");
      return;
    }
    tab.opener = null;
    setBusy("view");
    try {
      const url = URL.createObjectURL(await documentBlob(id, "pdf"));
      if (tab.closed) {
        URL.revokeObjectURL(url);
        return;
      }
      tab.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab.close();
      toast.error(getErrorMessage(e, "Không mở được PDF"));
    } finally {
      setBusy(null);
    }
  };
  const run = async (kind: "view" | "docx" | "pdf") => {
    if (kind === "view") return view();
    setBusy(kind);
    try {
      saveDownload(await documentBlob(id, kind), `${name}.${kind}`);
    } catch (e) {
      toast.error(getErrorMessage(e, "Không tải được file"));
    } finally {
      setBusy(null);
    }
  };
  // cùng kiểu nút với "Hồ sơ sáng kiến": Xem PDF / Tải về (logo Word) / Tải PDF (logo PDF)
  return (
    <div className="flex max-w-full shrink-0 flex-wrap justify-end gap-2">
      <Button
        type="button"
        size="sm"
        variant="soft"
        className="bg-white"
        disabled={!!busy}
        onClick={() => void run("view")}
        aria-label={`Xem PDF ${name} trong tab mới`}
      >
        {busy === "view" ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}Xem PDF
      </Button>
      <Button
        type="button"
        size="sm"
        variant="soft"
        className="bg-white"
        disabled={!!busy}
        onClick={() => void run("docx")}
        aria-label={`Tải file Word ${name}`}
      >
        {busy === "docx" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <img src="/icons/file-word.svg" alt="" aria-hidden="true" className="size-5 shrink-0" />
        )}
        Tải về
      </Button>
      <Button
        type="button"
        size="sm"
        variant="soft"
        className="bg-white"
        disabled={!!busy}
        onClick={() => void run("pdf")}
        aria-label={`Tải file PDF ${name}`}
      >
        {busy === "pdf" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <img src="/icons/file-pdf.svg" alt="" aria-hidden="true" className="size-5 shrink-0" />
        )}
        Tải PDF
      </Button>
    </div>
  );
}

/** Lập biên bản họp đơn vị (Mẫu 3) từ các sáng kiến đã chọn trên danh sách. */
function CreateMinutes({ draft }: { draft: NewMinutes }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [doneId, setDoneId] = useState<string | null>(null);
  const template = useQuery({
    queryKey: ["unit-minutes-template", draft.roundId],
    queryFn: async () => (await formTemplateApi.getById(await unitMinutesApi.template(draft.roundId))).data.result,
    retry: false,
    staleTime: 0,
  });
  const t = template.data;
  const unit = (draft.departmentName ?? user?.departmentName ?? "").toUpperCase();
  if (template.isLoading)
    return (
      <p role="status" className="py-8 text-center text-sm text-slate-500">
        Đang mở Mẫu 3…
      </p>
    );
  if (template.isError || !t?.version)
    return (
      <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {getErrorMessage(template.error, "Không mở được Mẫu 3 của đợt")}
      </p>
    );
  if (doneId)
    return (
      <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
        <p className="text-sm font-medium text-emerald-800">
          Đã lập biên bản cho {draft.innovationIds.length} sáng kiến và lưu trên hệ thống.
        </p>
        <DocumentActions id={doneId} name={t.name} />
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          onClick={() => navigate("/innovations/unit-minutes")}
        >
          Xem các biên bản đã lập
        </Button>
      </section>
    );
  return (
    <DynamicTemplateForm
      templateId={t.id}
      versionId={t.version.id}
      fields={t.version.fieldsV2Json ?? []}
      fixedContext
      contextNote={`${draft.innovationIds.length} sáng kiến đã chọn được đưa vào phần "Đánh giá sáng kiến". Điền nội dung cuộc họp và nhận xét từng sáng kiến rồi bấm tạo file.`}
      initialContext={{ roundId: draft.roundId, innovationIds: draft.innovationIds }}
      initialValues={{ don_vi: unit, nam_hoc: draft.academicYear ?? "", ngay_lap: today() }}
      onSubmit={async (values, context) => {
        const res = await markerTemplateApi.generate(t.id, t.version!.id, values, "blank", {
          ...context,
          innovationIds: draft.innovationIds,
        });
        setDoneId(res.data.result.generatedDocumentId);
        void cache.invalidateQueries({ queryKey: ["unit-minutes"] });
        toast.success("Đã tạo biên bản họp đơn vị");
      }}
    />
  );
}

const PAGE_SIZE = 10;

/** Biên bản đã lập: QTV khoa chỉ thấy khoa mình (cột Đơn vị ẩn), QLKH thấy mọi khoa. */
function MinutesList() {
  const { user } = useAuth();
  const { roundId, setRoundId, reset: resetRound, isDefault: isDefaultRound, rounds } = useRoundFilter();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const filter = roundId === "ALL" ? undefined : roundId;
  const list = useQuery({
    queryKey: ["unit-minutes", filter, q, page],
    queryFn: () => unitMinutesApi.list(filter, q, page, PAGE_SIZE),
  });
  const columns: ColumnDef<UnitMinutes>[] = [
    {
      header: "Đơn vị",
      hidden: !isUniversityAdmin(user),
      cell: (m) => <span className="font-medium text-slate-900">{m.departmentName ?? "Tất cả đơn vị"}</span>,
    },
    { header: "Sáng kiến", width: "w-24", align: "center", cell: (m) => m.innovationCount },
    { header: "Đợt", hidden: !!filter, cell: (m) => m.roundName ?? "—" },
    { header: "Người lập", cell: (m) => m.generatedBy ?? "—" },
    { header: "Ngày lập", width: "w-40", cell: (m) => viDateTime(m.createdAt) },
    {
      header: "Thao tác",
      align: "right",
      cell: (m) => <DocumentActions id={m.id} name={`Bien ban hop don vi - ${m.departmentName ?? "QLKH"}`} />,
    },
  ];
  return (
    <DataTableCard
      toolbar={
        <DataTableToolbar
          searchPlaceholder="Tìm theo đơn vị, tên file..."
          searchValue={q}
          onSearch={(v: string) => {
            setQ(v);
            setPage(0);
          }}
          onReset={() => {
            setQ("");
            resetRound();
            setPage(0);
          }}
          hasActiveFilters={!!q || !isDefaultRound}
          filters={
            <RoundFilterSelect
              value={roundId}
              rounds={rounds}
              onChange={(v) => {
                setRoundId(v);
                setPage(0);
              }}
            />
          }
        />
      }
    >
      <DataTable
        columns={columns}
        data={list.data?.content ?? []}
        keyExtractor={(m) => m.id}
        isLoading={list.isLoading}
        isError={list.isError}
        errorMessage={getErrorMessage(list.error, "Không tải được danh sách")}
        emptyIcon={FileText}
        emptyMessage={q || !isDefaultRound ? "Không có biên bản phù hợp" : "Chưa có biên bản nào"}
        pagination={{
          page,
          pageSize: PAGE_SIZE,
          totalElements: list.data?.totalElements ?? 0,
          totalPages: list.data?.totalPages ?? 0,
          onPageChange: setPage,
        }}
      />
    </DataTableCard>
  );
}

/** Trang biên bản họp đơn vị (Mẫu 3): danh sách và lập mới. */
export default function UnitMinutesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const draft = (location.state as NewMinutes | null) ?? null;
  const creating = location.pathname.endsWith("/new");

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
      <PageHeader
        title={creating ? "Lập biên bản" : pageTitle("unitMinutes")}
        breadcrumbs={creating ? pageCrumbs("unitMinutes", { label: "Lập biên bản" }) : pageCrumbs("unitMinutes")}
        help={
          creating
            ? undefined
            : 'Chọn sáng kiến ở trang danh sách sáng kiến rồi bấm "Biên bản họp (Mẫu 3)" để lập biên bản mới.'
        }
      />
      {creating ? (
        draft?.innovationIds?.length ? (
          <CreateMinutes draft={draft} />
        ) : (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p>Chọn các sáng kiến trên danh sách sáng kiến rồi bấm "Biên bản họp (Mẫu 3)".</p>
            <Button type="button" variant="outline" size="sm" onClick={() => navigate(-1)}>
              Quay lại
            </Button>
          </div>
        )
      ) : (
        <MinutesList />
      )}
    </div>
  );
}
