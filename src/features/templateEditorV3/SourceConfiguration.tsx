import { createContext, useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { FieldSchema, FieldSource } from "@/services/formTemplate.types";
import { INNOVATION_STATUS_OPTIONS } from "@/features/innovations/status";

const DEFAULT_STATUSES = INNOVATION_STATUS_OPTIONS.filter((s) => s.value !== "ALL" && s.value !== "DRAFT").flatMap(
  (s) => s.value.split(","),
);
import { AUTHOR_KEYS, USER_KEYS } from "./sources";

/** Đợt đang cấu hình nguồn (để chọn biểu mẫu / tiêu chí của đợt). */
export const SourceRoundContext = createContext<string | undefined>(undefined);
/** Các thuộc tính sáng kiến chọn được làm nguồn. */
export const INNOVATION_SOURCE_KEYS = [
  ["innovationName", "Tên sáng kiến"],
  ["isScore", "Loại chấm điểm"],
  ["basicText", "Căn cứ"],
  ["status", "Trạng thái"],
  ["result", "Kết luận"],
  ["authors", "Tất cả tác giả"],
  ["authorsWithUnit", "Tác giả – đơn vị"],
  ["authorsInline", "Tác giả (một dòng, cách dấu phẩy)"],
  ["authorName", "Tác giả chính"],
  ["departmentName", "Đơn vị tác giả chính"],
  ["academicYear", "Năm học của đợt"],
  ["roundName", "Tên đợt"],
  ["sequence", "Số thứ tự"],
];
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-sm";
/** Cấu hình nguồn dữ liệu của một trường. */
export function SourceConfiguration({
  field,
  onChange,
  showTypeSelector = true,
}: {
  field: FieldSchema;
  onChange: (patch: Partial<FieldSchema>) => void;
  showTypeSelector?: boolean;
}) {
  const boundRound = useContext(SourceRoundContext);
  const [referenceRound, setReferenceRound] = useState(boundRound ?? "");
  const source = field.source;
  /** nguồn tham chiếu / điểm chọn từ biểu mẫu hoặc tiêu chí của đợt: chỉ các nguồn này cần đợt để cấu hình */
  const catalogSource = source?.kind === "reference" || source?.kind === "score";
  const roundId = boundRound || source?.roundId || referenceRound;
  const catalog = useQuery({
    queryKey: ["template-source-catalog", roundId],
    queryFn: async () =>
      (
        await apiClient.get<{
          result: {
            templates: { id: string; name: string; fields: FieldSchema[] }[];
            criteria: { id: string; name: string }[];
          };
        }>("/api/form-templates/source-catalog", { params: { roundId: roundId || undefined } })
      ).data.result,
    enabled: source?.kind === "reference" || source?.kind === "score",
  });
  const rounds = useQuery({
    queryKey: ["template-source-rounds"],
    queryFn: async () =>
      (
        await apiClient.get<{ result: { content: { id: string; name: string }[] } }>("/api/innovation-rounds", {
          params: { size: 100 },
        })
      ).data.result.content,
    enabled: catalogSource && !boundRound,
  });
  const set = (patch: Partial<FieldSource>) => onChange({ source: { ...source!, ...patch } });
  const list = field.type === "table" || field.type === "repeat";
  const selected = catalog.data?.templates.find((t) => t.id === source?.templateId);
  const paths =
    selected?.fields.flatMap((f) =>
      f.columns ? f.columns.map((c) => ({ path: `${f.name}.${c.name}`, field: c })) : [{ path: f.name, field: f }],
    ) ?? [];
  if (!showTypeSelector && !source) return null;
  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3" data-source-configuration>
      {showTypeSelector && (
        <label className="block text-sm font-medium text-slate-700">
          Nguồn dữ liệu
          <select
            aria-label={`Nguồn dữ liệu ${field.name}`}
            className={input}
            value={source?.kind ?? "manual"}
            onChange={(e) => {
              if (e.target.value === "manual") return onChange({ source: undefined });
              const kind = e.target.value as FieldSource["kind"];
              onChange({
                source: {
                  kind,
                  key:
                    kind === "user"
                      ? "fullName"
                      : kind === "innovation"
                        ? "innovationName"
                        : kind === "score"
                          ? "total"
                          : undefined,
                },
                smartType: undefined,
                userFieldKey: undefined,
                ...(!list
                  ? {
                      type: kind === "score" ? "number" : "textarea",
                      format: undefined,
                      options: undefined,
                      optionKeys: undefined,
                      pattern: undefined,
                      signature: undefined,
                    }
                  : {}),
              });
            }}
          >
            <option value="manual">Nhập tay / cấu hình hiện có</option>
            {list ? (
              <>
                <option value="innovations">Danh sách sáng kiến</option>
                <option value="authors">Tác giả của sáng kiến (mỗi dòng một người)</option>
              </>
            ) : (
              <>
                <option value="innovation">Dữ liệu sáng kiến</option>
                <option value="user">Dữ liệu người dùng / tác giả của dòng</option>
                <option value="reference">Tham chiếu từ mẫu khác</option>
                <option value="score">Điểm HĐ Khoa</option>
              </>
            )}
          </select>
        </label>
      )}
      {/* bảng tác giả / đồng tác giả là nhu cầu phổ biến (Mẫu 2): gợi ý một chạm, tô vàng khi tên bảng / cột có chữ "tác giả" */}
      {showTypeSelector &&
        list &&
        source?.kind !== "authors" &&
        (() => {
          const plainName = (x?: string) =>
            (x ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
          const looksLikeAuthors = [
            field.name,
            field.label,
            ...(field.columns ?? []).flatMap((c) => [c.name, c.label]),
          ].some((x) => /tac.?gia/.test(plainName(x)));
          return (
            <div
              className={`flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-2 text-xs ${looksLikeAuthors ? "border-amber-300 bg-amber-50 text-amber-900" : "border-slate-200 bg-white text-slate-600"}`}
            >
              <span className="flex-1">
                Bảng danh sách tác giả? Hệ thống tự điền tác giả chính và đồng tác giả đã khai khi đăng ký.
              </span>
              <button
                type="button"
                className="rounded-md border border-[#21409A]/30 bg-white px-2 py-1 font-medium text-[#21409A] hover:bg-blue-50"
                onClick={() => onChange({ source: { kind: "authors" }, smartType: undefined, userFieldKey: undefined })}
              >
                Dùng danh sách tác giả
              </button>
            </div>
          );
        })()}
      {catalogSource && !boundRound && (
        <label className="block text-sm">
          Đợt dùng để cấu hình
          <select
            className={input}
            aria-label="Đợt cấu hình nguồn"
            value={referenceRound}
            onChange={(e) => setReferenceRound(e.target.value)}
          >
            <option value="">Chọn đợt</option>
            {rounds.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {source?.kind === "innovation" && (
        <label className="block text-sm">
          Thuộc tính sáng kiến
          <select
            aria-label="Thuộc tính sáng kiến"
            className={input}
            value={source.key}
            onChange={(e) => {
              const key = e.target.value;
              onChange({
                source: { ...source, key },
                type: key === "sequence" ? "number" : "textarea",
                format: undefined,
              });
            }}
          >
            {INNOVATION_SOURCE_KEYS.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {source?.kind === "user" && (
        <label className="block text-sm">
          Thuộc tính người dùng
          <select
            aria-label="Thuộc tính người dùng"
            className={input}
            value={source.key}
            onChange={(e) => set({ key: e.target.value })}
          >
            {USER_KEYS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {source?.kind === "authors" && (
        <p className="text-xs text-slate-600">
          Mỗi dòng là một tác giả: tác giả chính trước, rồi các đồng tác giả đã thêm khi đăng ký sáng kiến. Ở từng cột
          chọn "Thông tin tác giả của dòng"; cột không có dữ liệu (ngày sinh, chức danh, tỷ lệ %…) người nộp tự nhập.
        </p>
      )}
      {source?.kind === "author" && (
        <label className="block text-sm">
          Thông tin tác giả
          <select
            aria-label="Thông tin tác giả"
            className={input}
            value={source.key ?? "fullName"}
            onChange={(e) => {
              const key = e.target.value;
              onChange({ source: { ...source, key }, type: key === "sequence" ? "number" : "text", format: undefined });
            }}
          >
            {AUTHOR_KEYS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {source?.kind === "innovations" && (
        <>
          <label className="block text-sm">
            Loại sáng kiến
            <select
              aria-label="Lọc loại chấm điểm"
              className={input}
              value={source.isScore === undefined ? "all" : String(source.isScore)}
              onChange={(e) => set({ isScore: e.target.value === "all" ? undefined : e.target.value === "true" })}
            >
              <option value="all">Tất cả</option>
              <option value="true">Có chấm điểm</option>
              <option value="false">Không chấm điểm</option>
            </select>
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Trạng thái được đưa vào</legend>
            {INNOVATION_STATUS_OPTIONS.filter((s) => s.value !== "ALL").map((s) => {
              const keys = s.value.split(",");
              return (
                <label key={s.value} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={keys.every((k) => (source.statuses ?? DEFAULT_STATUSES).includes(k))}
                    onChange={(e) => {
                      const current = (source.statuses ?? DEFAULT_STATUSES).filter((k) => !keys.includes(k));
                      set({ statuses: e.target.checked ? [...current, ...keys] : current });
                    }}
                  />
                  {s.label}
                </label>
              );
            })}
          </fieldset>
        </>
      )}
      {source?.kind === "reference" && (
        <>
          <label className="block text-sm">
            Mẫu nguồn
            <select
              aria-label="Mẫu nguồn"
              className={input}
              value={source.templateId ?? ""}
              onChange={(e) => set({ templateId: e.target.value, paths: [], displayFormat: undefined })}
            >
              <option value="">Chọn mẫu</option>
              {catalog.data?.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="max-h-56 space-y-2 overflow-auto rounded border border-slate-200 bg-white p-2">
            <legend className="text-sm">Biến / cột nguồn</legend>
            {paths.map(({ path, field: child }) => (
              <label key={path} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={source.paths?.includes(path) ?? false}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...(source.paths ?? []), path]
                      : (source.paths ?? []).filter((p) => p !== path);
                    onChange({
                      source: { ...source, paths: next },
                      type: next.length === 1 ? child.type : "textarea",
                      format: undefined,
                      options: next.length === 1 ? child.options : undefined,
                      optionKeys: next.length === 1 ? child.optionKeys : undefined,
                    });
                  }}
                />
                {child.label} ({path})
              </label>
            ))}
          </fieldset>
          {["text", "textarea"].includes(field.type) && (
            <label className="block text-sm">
              Định dạng ghép (tùy chọn)
              <textarea
                className={input}
                value={source.displayFormat ?? ""}
                placeholder="Ví dụ: {ho_ten} - {bang.don_vi}"
                onChange={(e) => set({ displayFormat: e.target.value || undefined })}
              />
            </label>
          )}
        </>
      )}
      {source?.kind === "score" && (
        <>
          <label className="block text-sm">
            Điểm lấy tự động
            <select
              aria-label="Loại điểm"
              className={input}
              value={source.key ?? "total"}
              onChange={(e) =>
                onChange({
                  source: { ...source, key: e.target.value, criterionId: undefined },
                  type: e.target.value === "summary" ? "textarea" : "number",
                  format: undefined,
                })
              }
            >
              <option value="total">Tổng điểm</option>
              <option value="criterion">Điểm một tiêu chí cha</option>
              <option value="summary">Danh sách tiêu chí cha và điểm</option>
            </select>
          </label>
          {source.key === "criterion" && (
            <label className="block text-sm">
              Tiêu chí cha
              <select
                aria-label="Tiêu chí cha"
                className={input}
                value={source.criterionId ?? ""}
                onChange={(e) => set({ criterionId: e.target.value })}
              >
                <option value="">Chọn tiêu chí</option>
                {catalog.data?.criteria.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {catalog.isError && (
        <p role="alert" className="text-sm text-red-700">
          Không tải được danh mục nguồn.{" "}
          <button type="button" onClick={() => void catalog.refetch()}>
            Thử lại
          </button>
        </p>
      )}
    </section>
  );
}
