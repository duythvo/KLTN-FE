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
import { EVALUATION_ENABLED } from "@/lib/features";
import { AUDIENCES, EES_BASE, EES_TYPE_PREFIX, eesRoutes, rememberSavedTemplate, V3_BASE, v3Routes, type V3UploadState } from "@/features/templateEditorV3/templateMeta";
import { formTemplateApi as eesFormApi } from "@/features/evaluation/formTemplates";
import { slotOf, useDataCatalog } from "@/features/templateEditorV3/eesCatalog";
import { TemplateTypeSelect } from "@/features/templateEditorV3/TemplateTypeSelect";
import { TEMPLATE_MESSAGES } from "@/constants/messages";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

/**
 * Engine v3 template editor: the uploaded Word file is edited as Word (SuperDoc), variables are content controls.
 * Routes: /templates-v3/new and /templates-v3/:id (menu "Biểu mẫu Word v3"); the older /templates/new and
 * /templates/:id/visual-editor entry points still open it for v3 templates.
 */
export default function TemplateDocxEditorPage() {
  const { id } = useParams();
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const state = (location.state ?? {}) as V3UploadState;
  const inWorkspace = location.pathname.startsWith(V3_BASE);
  // Cùng trình soạn, mở từ "Cấu hình mẫu biểu" đánh giá viên chức (PHASE-13)
  // phân hệ Đánh giá viên chức tạm ngưng: không bật chế độ EES (mẫu EES đã xoá khỏi CSDL, V2_83)
  const ees = EVALUATION_ENABLED && location.pathname.startsWith(EES_BASE);
  const listPath = ees ? eesRoutes.list : inWorkspace ? v3Routes.list : "/innovation-rounds?tab=templates";
  const eesForms = useQuery({ queryKey: ["form-templates"], queryFn: eesFormApi.list, enabled: ees });
  const dataCatalog = useDataCatalog(ees).data;

  const [original, setOriginal] = useState<File | null>(state.file ?? null);
  const [working, setWorking] = useState<File | null>(state.file ?? null);
  /** SHA-256 of the original of the opened version: saving again does not upload it (cleared when another file is picked) */
  const [storedOriginalSha, setStoredOriginalSha] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldSchema[] | undefined>();
  const [name, setName] = useState(state.name ?? state.file?.name.replace(/\.docx$/i, "") ?? "");
  const [round, setRound] = useState<string | null>(state.innovationRoundId ?? params.get("roundId") ?? null);
  // a new template without a file: the "Tạo biểu mẫu" dialog, with the editor starting behind it
  const creating = !id && !original;
  const rounds = useQuery({
    queryKey: ["templates-v3", "rounds"], enabled: creating,
    queryFn: async () => (await innovationRoundApi.getAll({ page: 0, size: 100 })).data.result.content,
  });
  const [templateType, setTemplateType] = useState(state.templateType ?? "MAU_1");
  const [audience, setAudience] = useState(AUDIENCES.find(value => value === state.targetAudience) ?? AUDIENCES[0]);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  /** version the editor was opened on (an existing template) */
  const [versionId, setVersionId] = useState<string | null>(null);

  // ---- draft kept in the browser: unsaved work survives an expired session, a closed tab or a crash
  const userId = useOptionalAuth()?.user?.id ?? null;
  const key = draftKey(userId, id);
  const snapshot = useRef<EditorSnapshot | null>(null);
  /** a draft found when the page opened, offered for restoring */
  const [offer, setOffer] = useState<TemplateDraft | null>(null);
  /** the draft lookup finished (the "Tạo biểu mẫu" dialog waits for it, the offer would be hidden under it) */
  const [draftChecked, setDraftChecked] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  /** bumped by a restore: the editor is remounted on the draft */
  const [restoreSeq, setRestoreSeq] = useState(0);
  const latest = useRef({ key, id, versionId, name, round, templateType, audience, original, storedOriginalSha, dirty });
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
      key: m.key, savedAt, templateId: m.id ?? null, baseVersionId: m.versionId, name: m.name, innovationRoundId: m.round,
      templateType: m.templateType, targetAudience: m.audience, fields: snap.fields, compiled: snap.docx,
      original: m.original, originalName: m.original.name, originalSha256: m.storedOriginalSha,
    });
    setDraftSavedAt(savedAt);
  }, []);

  // Exporting the document blocks the page for ~0.5–1.5 s: done during a pause (10 s without a change), at the
  // latest every minute while editing goes on, in an idle moment of the browser.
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
  useEffect(() => { if (dirty) scheduleDraft(); }, [dirty, name, round, templateType, audience, scheduleDraft]);

  // the session expired: write the draft now, before the redirect to the login page
  useEffect(() => onBeforeSignOut(async () => {
    window.clearTimeout(draftTimer.current);
    await writeDraft().catch((e) => console.warn("draft", e));
  }), [writeDraft]);

  // a draft left by an earlier visit (expired session, closed tab…)
  useEffect(() => {
    if (loading) return;
    let canceled = false;
    draftStore.get(key)
      .then((d) => { if (!canceled && d && !latest.current.dirty) setOffer(d); })
      .catch((e) => console.warn("draft", e))
      .finally(() => { if (!canceled) setDraftChecked(true); });
    return () => { canceled = true; };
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
    setAudience(AUDIENCES.find(value => value === d.targetAudience) ?? AUDIENCES[0]);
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
      if (expectedRoundId && detail.innovationRoundId !== expectedRoundId) throw new Error(TEMPLATE_MESSAGES.templateRoundMismatch);
      if (detail.engineVersion !== "v3" || !detail.version) throw new Error("Template này không dùng trình soạn thảo Word v3.");
      const version = detail.version;
      const [orig, compiled] = await Promise.all([
        markerTemplateApi.download(id, version.id, "original"),
        markerTemplateApi.download(id, version.id, "compiled"),
      ]);
      if (canceled) return;
      setName(detail.name);
      setRound(detail.innovationRoundId ?? null);
      setTemplateType(detail.templateType || "MAU_1");
      setAudience(AUDIENCES.find(value => value === detail.targetAudience) ?? AUDIENCES[0]);
      setOriginal(new File([orig.data], detail.originalFileName || "template.docx"));
      setStoredOriginalSha(version.originalSha256 ?? null);
      setVersionId(version.id);
      setWorking(new File([compiled.data], detail.originalFileName || "template.docx"));
      setFields(version.fieldsV2Json ?? []);
    })()
      .catch((e) => !canceled && setError(getErrorMessage(e, COMMON_UI_MESSAGES.formTemplateOpenFailed)))
      .finally(() => !canceled && setLoading(false));
    return () => { canceled = true; };
  }, [id, params]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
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
    // a new version of an opened template: the original is unchanged, only its hash is sent
    const reuse = !!id && !!storedOriginalSha;
    if ((reuse ? 0 : original.size) + compiled.size > 9.5 * 1024 * 1024) throw new Error("Tổng hai file vượt giới hạn upload 10 MB của hệ thống.");
    setSaving(true);
    try {
      const metadata: MarkerTemplateSaveRequest = {
        name: name.trim(), engineVersion: "v3", schemaVersion: 2, fields: schema,
        // đánh giá viên chức: đối tượng theo chức năng của mẫu (giai đoạn / nhóm người dùng), không chọn tay
        innovationRoundId: round || null, templateType: templateType.trim(), targetAudience: slotOf(dataCatalog, templateType)?.audience ?? audience,
        ...(reuse ? { originalSha256: storedOriginalSha! } : {}),
      };
      const addVersion = async () => {
        try {
          return await markerTemplateApi.addVersion(id!, metadata, reuse ? null : original, compiled);
        } catch (e) {
          // someone saved another original meanwhile: send ours after all
          const message = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? "";
          if (!reuse || !message.includes("gửi lại file gốc")) throw e;
          return markerTemplateApi.addVersion(id!, { ...metadata, originalSha256: undefined }, original, compiled);
        }
      };
      const response = id ? await addVersion() : await markerTemplateApi.create(metadata, original, compiled);
      // every cached list/detail is stale, but nothing is refetched now (pages refetch when shown)
      await cache.invalidateQueries({ refetchType: "none" });
      window.clearTimeout(draftTimer.current);
      latest.current.dirty = false;
      setDirty(false);
      await draftStore.remove(key).catch((e) => console.warn("draft", e));
      toast.success(COMMON_UI_MESSAGES.formTemplateSaved);
      rememberSavedTemplate(response.data.result.id);
      // chức năng chưa dùng mẫu nào: mẫu vừa lưu được dùng luôn (đổi mẫu khác ở trang Cấu hình mẫu biểu)
      const code = templateType.startsWith(EES_TYPE_PREFIX) ? templateType.slice(EES_TYPE_PREFIX.length) : null;
      const form = code ? eesForms.data?.find((f) => f.code === code) : undefined;
      if (form && !form.v3TemplateId) {
        await eesFormApi.bindV3(form.code, response.data.result.id)
          .then(() => toast.success(`Đã dùng mẫu này cho “${form.name}”.`))
          .catch((e) => toast.warning(getErrorMessage(e, "Chưa gắn được mẫu vào chức năng — gắn ở trang Cấu hình mẫu biểu.")));
      }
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
            onChange={(e) => { setName(e.target.value); setDirty(true); }}
          />
          {ees && slotOf(dataCatalog, templateType) && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700" title="Đối tượng tự theo chức năng của mẫu">
              {slotOf(dataCatalog, templateType)!.audience} · {slotOf(dataCatalog, templateType)!.stage}
            </span>
          )}
          {ees ? (
            <select aria-label="Biểu mẫu đánh giá viên chức" className="rounded border border-slate-300 p-2 text-sm" value={templateType}
              onChange={(e) => { setTemplateType(e.target.value); setDirty(true); }}>
              {!templateType.startsWith(EES_TYPE_PREFIX) && <option value={templateType}>— Chọn biểu mẫu —</option>}
              {(eesForms.data ?? []).map((f) => <option key={f.code} value={EES_TYPE_PREFIX + f.code}>{f.name}</option>)}
            </select>
          ) : <>
          <TemplateTypeSelect value={templateType} onChange={value => { setTemplateType(value); setDirty(true); }} />
          <select aria-label="Đối tượng" className="rounded border border-slate-300 p-2 text-sm" value={audience} onChange={(e) => { setAudience(e.target.value); setDirty(true); }}>
            {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
          </select>
          </>}
          {dirty && <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Chưa lưu</span>}
          {dirty && draftSavedAt && (
            <span className="text-xs text-slate-500" data-draft-saved title="Bản nháp được giữ trong trình duyệt này đến khi lưu mẫu">
              Đã lưu nháp {new Date(draftSavedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            {id && <DeleteMarkerTemplate id={id} name={name} disabled={saving} onDeleted={() => navigate(listPath)} />}
            {id && <Button size="sm" variant="outline" onClick={() => navigate(ees ? eesRoutes.fill(id) : inWorkspace ? v3Routes.fill(id) : `/templates/${id}/test-form`)}>Điền thử</Button>}
            <Button size="sm" variant="outline" onClick={() => navigate(listPath)}><X className="size-4 text-rose-600" />Đóng</Button>
          </div>
        </div>
      </div>

      {loading && <p role="status" className="text-sm text-slate-600">Đang mở template…</p>}
      {error && <p role="alert" className="rounded border border-red-300 bg-white p-3 text-red-700">{error}</p>}

      {offer && (
        <div role="alert" data-draft-offer className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <History className="size-5 shrink-0" />
          <div className="min-w-[240px] flex-1">
            <p className="font-semibold">Có bản nháp chưa lưu{offer.name ? ` "${offer.name}"` : ""} lúc {new Date(offer.savedAt).toLocaleString("vi-VN")}</p>
            <p className="text-amber-800">
              {offer.fields.length} biến. Bản nháp được giữ tự động trong trình duyệt (ví dụ khi phiên đăng nhập hết hạn).
              {versionId && offer.baseVersionId && offer.baseVersionId !== versionId && " Lưu ý: biểu mẫu đã có phiên bản mới hơn từ sau khi bản nháp được tạo."}
            </p>
          </div>
          <Button size="sm" onClick={() => restoreDraft(offer)}>Khôi phục bản nháp</Button>
          <Button size="sm" variant="outline" onClick={discardDraft}>Bỏ bản nháp</Button>
        </div>
      )}

      {creating && draftChecked && !offer && (
        <CreateTemplateDialog
          initial={{ name: state.name, innovationRoundId: round, templateType: state.templateType, targetAudience: state.targetAudience }}
          rounds={rounds.data ?? []}
          eesForms={ees ? [...(eesForms.data ?? []).map((f) => ({ code: f.code, name: f.name })),
            { code: "BO_SUNG", name: "Mẫu bổ sung (tự chọn đối tượng, gắn vào đợt khi tạo đợt)" }] : undefined}
          onClose={() => navigate(listPath)}
          onStart={(start) => {
            pickFile(start.file);
            if (start.name) setName(start.name);
            setRound(start.innovationRoundId ?? null);
            if (start.templateType) setTemplateType(start.templateType);
            setAudience(AUDIENCES.find(value => value === start.targetAudience) ?? AUDIENCES[0]);
          }}
        />
      )}

      {(working || creating) && !loading && !error && (
        <TemplateDocxEditor
          roundId={round ?? undefined}
          // a new template keeps the editor it started behind the dialog; an opened one is mounted with its file
          key={`${id && working ? `${working.name}.${working.size}.${working.lastModified}` : "editor"}#${restoreSeq}`}
          file={working}
          initialFields={fields}
          saving={saving}
          onSave={save}
          onDirty={() => { setDirty(true); scheduleDraft(); }}
          snapshotRef={snapshot}
          // mẫu đánh giá viên chức (loại "EES:…") dùng "Dữ liệu thông minh" dù mở từ trang nào
          ees={ees || EVALUATION_ENABLED && templateType.toUpperCase().startsWith(EES_TYPE_PREFIX) ? { slot: templateType.toUpperCase().startsWith(EES_TYPE_PREFIX) ? templateType.slice(EES_TYPE_PREFIX.length) : undefined } : undefined}
        />
      )}

      {id && <TemplateVersionHistory templateId={id} />}
    </main>
  );
}
