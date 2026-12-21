import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, History, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formTemplateApi } from "@/features/formTemplates/api";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { TemplateVersionHistory } from "@/features/formTemplates/components/TemplateVersionHistory";
import { DeleteMarkerTemplate } from "@/features/formTemplates/components/DeleteMarkerTemplate";
import { TemplateDocxEditor, type EditorSnapshot } from "@/features/templateEditorV3/TemplateDocxEditor";
import { draftKey, draftStore, type TemplateDraft } from "@/features/templateEditorV3/draftStore";
import { useOptionalAuth } from "@/context/AuthContext";
import { onBeforeSignOut } from "@/lib/sessionGuard";
import { CreateTemplateDialog } from "@/features/templateEditorV3/CreateTemplateDialog";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import type { FieldSchema, MarkerTemplateSaveRequest } from "@/services/formTemplate.types";
import {
  AUDIENCES,
  rememberSavedTemplate,
  V3_BASE,
  v3Routes,
  type V3UploadState,
} from "@/features/templateEditorV3/templateMeta";
import { TemplateTypeSelect } from "@/features/templateEditorV3/TemplateTypeSelect";
import { TEMPLATE_MESSAGES } from "@/constants/messages";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

/**
 * Trình soạn biểu mẫu engine v3: file Word tải lên được sửa như Word (SuperDoc), biến là content control.
 * Route: /templates-v3/new và /templates-v3/:id (menu "Biểu mẫu Word v3"); các lối vào cũ /templates/new và
 * /templates/:id/visual-editor vẫn mở trình soạn này cho biểu mẫu v3.
 */
export default function TemplateDocxEditorPage() {
  const { id } = useParams();
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const state = (location.state ?? {}) as V3UploadState;
  const inWorkspace = location.pathname.startsWith(V3_BASE);
  const listPath = inWorkspace ? v3Routes.list : "/innovation-rounds?tab=templates";

  const [original, setOriginal] = useState<File | null>(state.file ?? null);
  const [working, setWorking] = useState<File | null>(state.file ?? null);
  /** SHA-256 file gốc của phiên bản đang mở: lưu lại thì không tải lên nữa (bị xóa khi chọn file khác) */
  const [storedOriginalSha, setStoredOriginalSha] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldSchema[] | undefined>();
  const [name, setName] = useState(state.name ?? state.file?.name.replace(/\.docx$/i, "") ?? "");
  const [round, setRound] = useState<string | null>(state.innovationRoundId ?? params.get("roundId") ?? null);
  // a new template without a file: the "Tạo biểu mẫu" dialog, with the editor starting behind it
  const creating = !id && !original;
  const rounds = useQuery({
    queryKey: ["templates-v3", "rounds"],
    enabled: creating,
    queryFn: async () => (await innovationRoundApi.getAll({ page: 0, size: 100 })).data.result.content,
  });
  const [templateType, setTemplateType] = useState(state.templateType ?? "MAU_1");
  const [audience, setAudience] = useState(AUDIENCES.find((value) => value === state.targetAudience) ?? AUDIENCES[0]);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  /** phiên bản lúc mở trình soạn (biểu mẫu có sẵn) */
  const [versionId, setVersionId] = useState<string | null>(null);

  // ---- bản nháp giữ trong trình duyệt: phần chưa lưu không mất khi phiên hết hạn, đóng tab hoặc trình duyệt lỗi
  const userId = useOptionalAuth()?.user?.id ?? null;
  const key = draftKey(userId, id);
  const snapshot = useRef<EditorSnapshot | null>(null);
  /** bản nháp tìm thấy lúc mở trang, đề nghị khôi phục */
  const [offer, setOffer] = useState<TemplateDraft | null>(null);
  /** the draft lookup finished (the "Tạo biểu mẫu" dialog waits for it, the offer would be hidden under it) */
  const [draftChecked, setDraftChecked] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  /** tăng khi khôi phục: trình soạn được dựng lại trên bản nháp */
  const [restoreSeq, setRestoreSeq] = useState(0);
  const latest = useRef({
    key,
    id,
    versionId,
    name,
    round,
    templateType,
    audience,
    original,
    storedOriginalSha,
    dirty,
  });
  useEffect(() => {
    latest.current = { key, id, versionId, name, round, templateType, audience, original, storedOriginalSha, dirty };
  });

  const writeDraft = useCallback(async () => {
    const m = latest.current;
    if (!m.dirty || !m.original || !snapshot.current) return;
    const snap = await snapshot.current();
    if (!snap) return;
    const savedAt = Date.now();
    await draftStore.put({
      key: m.key,
      savedAt,
      templateId: m.id ?? null,
      baseVersionId: m.versionId,
      name: m.name,
      innovationRoundId: m.round,
      templateType: m.templateType,
      targetAudience: m.audience,
      fields: snap.fields,
      compiled: snap.docx,
      original: m.original,
      originalName: m.original.name,
      originalSha256: m.storedOriginalSha,
    });
    setDraftSavedAt(savedAt);
  }, []);

  // Xuất văn bản làm trang đứng ~0,5–1,5 giây: làm khi người dùng ngừng (10 giây không đổi gì), chậm nhất mỗi
  // phút khi vẫn đang sửa, vào lúc trình duyệt rảnh.
  const draftTimer = useRef<number | undefined>(undefined);
  const pendingSince = useRef(0);
  const scheduleDraft = useCallback(() => {
    pendingSince.current ||= Date.now();
    window.clearTimeout(draftTimer.current);
    const wait = Math.max(0, Math.min(10_000, pendingSince.current + 60_000 - Date.now()));
    draftTimer.current = window.setTimeout(() => {
      const write = () => {
        pendingSince.current = 0;
        writeDraft().catch((e) => console.warn("draft", e));
      };
      if ("requestIdleCallback" in window) window.requestIdleCallback(write, { timeout: 2_000 });
      else write();
    }, wait);
  }, [writeDraft]);
  useEffect(() => () => window.clearTimeout(draftTimer.current), []);
  useEffect(() => {
    if (dirty) scheduleDraft();
  }, [dirty, name, round, templateType, audience, scheduleDraft]);

  // phiên đã hết hạn: ghi bản nháp ngay, trước khi chuyển sang trang đăng nhập
  useEffect(
    () =>
      onBeforeSignOut(async () => {
        window.clearTimeout(draftTimer.current);
        await writeDraft().catch((e) => console.warn("draft", e));
      }),
    [writeDraft],
  );

  // bản nháp còn từ lần trước (phiên hết hạn, đóng tab…)
  useEffect(() => {
    if (loading) return;
    let canceled = false;
    draftStore
      .get(key)
      .then((d) => {
        if (!canceled && d && !latest.current.dirty) setOffer(d);
      })
      .catch((e) => console.warn("draft", e))
      .finally(() => {
        if (!canceled) setDraftChecked(true);
      });
    return () => {
      canceled = true;
    };
  }, [key, loading]);

  const restoreDraft = (d: TemplateDraft) => {
    const mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    setOriginal(new File([d.original], d.originalName, { type: mime }));
    setWorking(new File([d.compiled], d.originalName, { type: mime, lastModified: d.savedAt }));
    setStoredOriginalSha(d.originalSha256);
    setFields(d.fields);
    setName(d.name);
    setRound(d.innovationRoundId);
    setTemplateType(d.templateType);
    setAudience(AUDIENCES.find((value) => value === d.targetAudience) ?? AUDIENCES[0]);
    setDirty(true);
    setDraftSavedAt(d.savedAt);
    setRestoreSeq((n) => n + 1);
    setOffer(null);
    toast.success(COMMON_UI_MESSAGES.templateDraftRestored);
  };
  const discardDraft = () => {
    setOffer(null);
    draftStore.remove(key).catch((e) => console.warn("draft", e));
  };

  useEffect(() => {
    if (!id) return;
    let canceled = false;
    void (async () => {
      const detail = (await formTemplateApi.getById(id)).data.result;
      const expectedRoundId = params.get("roundId");
      if (expectedRoundId && detail.innovationRoundId !== expectedRoundId)
        throw new Error(TEMPLATE_MESSAGES.templateRoundMismatch);
      if (detail.engineVersion !== "v3" || !detail.version)
        throw new Error("Template này không dùng trình soạn thảo Word v3.");
      const version = detail.version;
      const [orig, compiled] = await Promise.all([
        markerTemplateApi.download(id, version.id, "original"),
        markerTemplateApi.download(id, version.id, "compiled"),
      ]);
      if (canceled) return;
      setName(detail.name);
      setRound(detail.innovationRoundId ?? null);
      setTemplateType(detail.templateType || "MAU_1");
      setAudience(AUDIENCES.find((value) => value === detail.targetAudience) ?? AUDIENCES[0]);
      setOriginal(new File([orig.data], detail.originalFileName || "template.docx"));
      setStoredOriginalSha(version.originalSha256 ?? null);
      setVersionId(version.id);
      setWorking(new File([compiled.data], detail.originalFileName || "template.docx"));
      setFields(version.fieldsV2Json ?? []);
    })()
      .catch((e) => !canceled && setError(getErrorMessage(e, COMMON_UI_MESSAGES.formTemplateOpenFailed)))
      .finally(() => !canceled && setLoading(false));
    return () => {
      canceled = true;
    };
  }, [id, params]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const pickFile = (f?: File) => {
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) return toast.error("Chỉ hỗ trợ file Word .docx");
    setOriginal(f);
    setWorking(f);
    setStoredOriginalSha(null);
    setFields([]);
    if (!name) setName(f.name.replace(/\.docx$/i, ""));
  };

  const save = async (schema: FieldSchema[], compiled: Blob) => {
    if (!original) throw new Error("Chưa có file Word.");
    if (!name.trim()) throw new Error("Vui lòng nhập tên template.");
    if (!templateType.trim()) throw new Error(TEMPLATE_MESSAGES.typeRequired);
    // phiên bản mới của biểu mẫu đang mở: file gốc không đổi, chỉ gửi mã băm
    const reuse = !!id && !!storedOriginalSha;
    if ((reuse ? 0 : original.size) + compiled.size > 9.5 * 1024 * 1024)
      throw new Error("Tổng hai file vượt giới hạn upload 10 MB của hệ thống.");
    setSaving(true);
    try {
      const metadata: MarkerTemplateSaveRequest = {
        name: name.trim(),
        engineVersion: "v3",
        schemaVersion: 2,
        fields: schema,
        innovationRoundId: round || null,
        templateType: templateType.trim(),
        targetAudience: audience,
        ...(reuse ? { originalSha256: storedOriginalSha! } : {}),
      };
      const addVersion = async () => {
        try {
          return await markerTemplateApi.addVersion(id!, metadata, reuse ? null : original, compiled);
        } catch (e) {
          // trong lúc đó có người lưu file gốc khác: vẫn gửi file của mình
          const message = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? "";
          if (!reuse || !message.includes("gửi lại file gốc")) throw e;
          return markerTemplateApi.addVersion(id!, { ...metadata, originalSha256: undefined }, original, compiled);
        }
      };
      const response = id ? await addVersion() : await markerTemplateApi.create(metadata, original, compiled);
      // mọi danh sách/chi tiết đã cache đều cũ, nhưng không tải lại ngay (trang tự tải lại khi hiện)
      await cache.invalidateQueries({ refetchType: "none" });
      window.clearTimeout(draftTimer.current);
      latest.current.dirty = false;
      setDirty(false);
      await draftStore.remove(key).catch((e) => console.warn("draft", e));
      toast.success(COMMON_UI_MESSAGES.formTemplateSaved);
      rememberSavedTemplate(response.data.result.id);
      // Back to the page the editor was opened from (workspace list, "Cấu hình biểu mẫu" tab…); it reloads its list.
      if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
      else navigate(listPath, { replace: true });
    } catch (e) {
      throw new Error(getErrorMessage(e, COMMON_UI_MESSAGES.formTemplateSaveFailed), { cause: e });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <FileText className="size-5 text-[#21409A]" />
          <input
            aria-label="Tên template"
            className="min-w-[260px] flex-1 rounded border border-slate-300 p-2 text-sm font-semibold"
            placeholder="Tên biểu mẫu…"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
          />
          <TemplateTypeSelect
            value={templateType}
            onChange={(value) => {
              setTemplateType(value);
              setDirty(true);
            }}
          />
          <select
            aria-label="Đối tượng"
            className="rounded border border-slate-300 p-2 text-sm"
            value={audience}
            onChange={(e) => {
              setAudience(e.target.value);
              setDirty(true);
            }}
          >
            {AUDIENCES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          {dirty && (
            <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
              Chưa lưu
            </span>
          )}
          {dirty && draftSavedAt && (
            <span
              className="text-xs text-slate-500"
              data-draft-saved
              title="Bản nháp được giữ trong trình duyệt này đến khi lưu mẫu"
            >
              Đã lưu nháp {new Date(draftSavedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            {id && <DeleteMarkerTemplate id={id} name={name} disabled={saving} onDeleted={() => navigate(listPath)} />}
            {id && (
              <Button
                size="sm"
                variant="soft"
                onClick={() => navigate(inWorkspace ? v3Routes.fill(id) : `/templates/${id}/test-form`)}
              >
                Điền thử
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => navigate(listPath)}>
              <X className="size-4 text-rose-600" />
              Đóng
            </Button>
          </div>
        </div>
      </div>

      {loading && (
        <p role="status" className="text-sm text-slate-600">
          Đang mở template…
        </p>
      )}
      {error && (
        <p role="alert" className="rounded border border-red-300 bg-white p-3 text-red-700">
          {error}
        </p>
      )}

      {offer && (
        <div
          role="alert"
          data-draft-offer
          className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <History className="size-5 shrink-0" />
          <div className="min-w-[240px] flex-1">
            <p className="font-semibold">
              Có bản nháp chưa lưu{offer.name ? ` "${offer.name}"` : ""} lúc{" "}
              {new Date(offer.savedAt).toLocaleString("vi-VN")}
            </p>
            <p className="text-amber-800">
              {offer.fields.length} biến. Bản nháp được giữ tự động trong trình duyệt (ví dụ khi phiên đăng nhập hết
              hạn).
              {versionId &&
                offer.baseVersionId &&
                offer.baseVersionId !== versionId &&
                " Lưu ý: biểu mẫu đã có phiên bản mới hơn từ sau khi bản nháp được tạo."}
            </p>
          </div>
          <Button size="sm" onClick={() => restoreDraft(offer)}>
            Khôi phục bản nháp
          </Button>
          <Button size="sm" variant="dangerSoft" onClick={discardDraft}>
            Bỏ bản nháp
          </Button>
        </div>
      )}

      {creating && draftChecked && !offer && (
        <CreateTemplateDialog
          initial={{
            name: state.name,
            innovationRoundId: round,
            templateType: state.templateType,
            targetAudience: state.targetAudience,
          }}
          rounds={rounds.data ?? []}
          onClose={() => navigate(listPath)}
          onStart={(start) => {
            pickFile(start.file);
            if (start.name) setName(start.name);
            setRound(start.innovationRoundId ?? null);
            if (start.templateType) setTemplateType(start.templateType);
            setAudience(AUDIENCES.find((value) => value === start.targetAudience) ?? AUDIENCES[0]);
          }}
        />
      )}

      {(working || creating) && !loading && !error && (
        <TemplateDocxEditor
          roundId={round ?? undefined}
          // biểu mẫu mới giữ trình soạn đã khởi động phía sau hộp thoại; biểu mẫu đã có thì dựng kèm file của nó
          key={`${id && working ? `${working.name}.${working.size}.${working.lastModified}` : "editor"}#${restoreSeq}`}
          file={working}
          initialFields={fields}
          saving={saving}
          onSave={save}
          onDirty={() => {
            setDirty(true);
            scheduleDraft();
          }}
          snapshotRef={snapshot}
        />
      )}

      {id && <TemplateVersionHistory templateId={id} />}
    </main>
  );
}
