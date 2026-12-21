import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { departmentApi } from "@/features/departments/api";
import { useOptionalAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import type { FieldSchema, ResolvedSources, SourceContext } from "@/services/formTemplate.types";
import type { MarkerFormValues } from "../markerFormValidation";
import { MarkerTemplateForm } from "./MarkerTemplateForm";

/** Biểu mẫu có trường (kể cả cột bảng) lấy dữ liệu từ nguồn không. */
export const hasDynamicSources = (fields: FieldSchema[]): boolean =>
  fields.some((f) => f.source || (f.columns && hasDynamicSources(f.columns)));
/** Form điền biểu mẫu v3: tự lấy dữ liệu nguồn, tính ô tự tính, kiểm tra giá trị, lưu nháp / tạo văn bản. */
export function DynamicTemplateForm({
  templateId,
  versionId,
  fields,
  initialValues = {},
  initialContext,
  roundId,
  readOnly,
  onSubmit,
  onChange,
  onContextChange,
  fixedContext = false,
  contextNote,
  sampleButton = false,
}: {
  templateId: string;
  versionId: string;
  fields: FieldSchema[];
  initialValues?: MarkerFormValues;
  initialContext?: SourceContext;
  roundId?: string;
  readOnly?: boolean;
  onChange?: (values: MarkerFormValues) => void;
  /** ngữ cảnh nguồn mới nhất (mỗi dòng tự điền thuộc tác giả / sáng kiến nào); trang lưu nó cùng bản nháp */
  onContextChange?: (context: SourceContext) => void;
  /** round and innovation are given by the page (đăng ký / sửa sáng kiến): no pickers, only "Cập nhật dữ liệu" */
  fixedContext?: boolean;
  /** dòng giải thích thay cho câu mặc định khi fixedContext */
  contextNote?: string;
  /** show "Điền dữ liệu mẫu" (fills empty fields only) */
  sampleButton?: boolean;
  onSubmit?: (values: MarkerFormValues, context: SourceContext) => Promise<void>;
}) {
  const user = useOptionalAuth()?.user;
  const global = user?.roles?.some((r) => ["ADMIN", "QUAN_TRI_VIEN_QLKH_HTQT"].includes(r.name));
  const [context, setContext] = useState<SourceContext>({
    ...initialContext,
    roundId: initialContext?.roundId ?? roundId,
  });
  const values = useRef(initialValues);
  const bindings = useRef(initialContext?.rowBindings);
  const [submitError, setSubmitError] = useState("");
  const hasList = fields.some((f) => f.source?.kind === "innovations");
  const needsInnovation = !hasList && hasDynamicSources(fields) && fields.some((f) => f.source?.kind !== "user");
  const rounds = useQuery({
    queryKey: ["source-form-rounds"],
    enabled: !roundId && !readOnly,
    queryFn: async () =>
      (
        await apiClient.get<{ result: { content: { id: string; name: string }[] } }>("/api/innovation-rounds", {
          params: { size: 100 },
        })
      ).data.result.content,
  });
  const departments = useQuery({
    queryKey: ["source-form-departments"],
    enabled: !!global && !readOnly,
    queryFn: async () => (await departmentApi.getAll({ size: 100 })).data.result.content,
  });
  const innovations = useQuery({
    queryKey: ["source-form-innovations", context.roundId, context.departmentId],
    enabled: needsInnovation && !!context.roundId && !readOnly,
    queryFn: async () =>
      (
        await apiClient.get<{ result: { id: string; name: string }[] }>("/api/form-templates/source-innovations", {
          params: { roundId: context.roundId, departmentId: context.departmentId },
        })
      ).data.result,
  });
  const resolve = async (input: MarkerFormValues) =>
    (
      await apiClient.post<{ result: ResolvedSources }>(`/api/form-templates/${templateId}/resolve`, {
        versionId,
        values: input,
        context: { ...context, rowBindings: bindings.current },
      })
    ).data.result;
  const resolved = useQuery({
    queryKey: [
      "resolved-template-form",
      templateId,
      versionId,
      context.roundId,
      context.departmentId,
      context.innovationId,
    ],
    enabled: !!context.roundId && (!needsInnovation || !!context.innovationId),
    refetchOnWindowFocus: "always",
    staleTime: 0,
    queryFn: async () => {
      const result = await resolve(values.current);
      bindings.current = result.context.rowBindings;
      values.current = result.values;
      onContextChange?.(result.context);
      return result;
    },
  });
  const select = "w-full rounded-md border border-slate-300 bg-white p-2 text-sm";
  return (
    <div className="space-y-4" data-dynamic-template-form>
      {!readOnly && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
          {!fixedContext && (
            <>
              <label className="min-w-48 flex-1 text-sm">
                Đợt sáng kiến
                <select
                  aria-label="Đợt dữ liệu"
                  className={select}
                  disabled={!!roundId}
                  value={context.roundId ?? ""}
                  onChange={(e) => {
                    values.current = {};
                    bindings.current = undefined;
                    setContext({ ...context, roundId: e.target.value, innovationId: undefined });
                  }}
                >
                  <option value="">Chọn đợt</option>
                  {roundId && <option value={roundId}>Đợt của biểu mẫu</option>}
                  {rounds.data?.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              {global && (
                <label className="min-w-48 flex-1 text-sm">
                  Khoa/Viện
                  <select
                    aria-label="Khoa dữ liệu"
                    className={select}
                    value={context.departmentId ?? ""}
                    onChange={(e) =>
                      setContext({ ...context, departmentId: e.target.value || undefined, innovationId: undefined })
                    }
                  >
                    <option value="">Tất cả đơn vị</option>
                    {departments.data?.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.departmentName}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {needsInnovation && (
                <label className="min-w-48 flex-1 text-sm">
                  Sáng kiến
                  <select
                    aria-label="Sáng kiến dữ liệu"
                    className={select}
                    value={context.innovationId ?? ""}
                    onChange={(e) => setContext({ ...context, innovationId: e.target.value })}
                  >
                    <option value="">Chọn sáng kiến</option>
                    {innovations.data?.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          {fixedContext && (
            <p className="flex-1 text-sm text-slate-600">
              {contextNote ??
                'Dữ liệu tự điền lấy từ sáng kiến đang đăng ký (tác giả, đồng tác giả…). Sửa đồng tác giả xong thì bấm "Cập nhật dữ liệu".'}
            </p>
          )}
          <Button
            type="button"
            variant="soft"
            disabled={resolved.isFetching || !context.roundId}
            onClick={() => void resolved.refetch()}
          >
            Cập nhật dữ liệu
          </Button>
        </div>
      )}
      {resolved.isFetching && (
        <p role="status" className="text-sm text-slate-600">
          Đang lấy dữ liệu nguồn…
        </p>
      )}
      {resolved.isError && (
        <p role="alert" className="text-sm text-red-700">
          Không lấy được dữ liệu nguồn.{" "}
          <button type="button" onClick={() => void resolved.refetch()}>
            Thử lại
          </button>
        </p>
      )}
      {resolved.data?.warnings.length ? (
        <div role="status" className="rounded border border-amber-300 p-3 text-sm text-amber-900">
          <ul>
            {resolved.data.warnings.map((w, i) => (
              <li key={i}>
                {w.path}: {w.message}
                {w.required ? " (bắt buộc)" : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {submitError && (
        <p role="alert" className="text-sm text-red-700">
          {submitError}
        </p>
      )}
      {resolved.data && (
        <MarkerTemplateForm
          key={resolved.dataUpdatedAt}
          fields={fields}
          initialValues={resolved.data.values}
          readOnly={readOnly}
          sampleButton={sampleButton}
          onChange={(next) => {
            values.current = next;
            onChange?.(next);
          }}
          onSubmit={
            onSubmit
              ? async (input) => {
                  setSubmitError("");
                  const fresh = await resolve(input);
                  bindings.current = fresh.context.rowBindings;
                  values.current = fresh.values;
                  onContextChange?.(fresh.context);
                  if (fresh.warnings.some((w) => w.required)) {
                    const message = fresh.warnings
                      .filter((w) => w.required)
                      .map((w) => `${w.path}: ${w.message}`)
                      .join("; ");
                    setSubmitError(message);
                    throw new Error(message);
                  }
                  await onSubmit(fresh.values, fresh.context);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
