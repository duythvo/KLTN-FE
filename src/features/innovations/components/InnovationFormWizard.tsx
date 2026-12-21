import { DynamicTemplateForm, hasDynamicSources } from "@/features/formTemplates/components/DynamicTemplateForm";
import { draftKey, readDraft, useAutoSaveDraft } from "@/lib/localDraft";
import { DraftRestoredNote } from "@/components/common/DraftRestoredNote";
import { pageCrumbs, pageHeading, pageTitle } from "@/constants/navigation";
import { isUnitSignature } from "@/features/templateEditorV3/fields";
import { DraftCheckButton, DraftCheckResult } from "@/features/duplicateCheck/DraftCheck";
import { useDraftCheck } from "@/features/duplicateCheck/useDraftCheck";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CoauthorEditor } from "./CoauthorEditor";
import type { InnovationCoInnovationRequest } from "@/services/innovation.types";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useOptionalAuth } from "@/context/AuthContext";
import { formTemplateApi } from "@/features/formTemplates/api";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import type { MarkerFormValues } from "@/features/formTemplates/markerFormValidation";
import type { SourceContext, FormTemplateDetailResponse } from "@/services/formTemplate.types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { innovationApi } from "../api";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { RoundGuideButton } from "@/features/innovationRounds/components/DecisionOverview";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

const FORMS = [
  { type: "MAU_1", label: "Mẫu 1" },
  { type: "MAU_2", label: "Mẫu 2" },
] as const;
type FormType = (typeof FORMS)[number]["type"];

interface Setup {
  roundId: string;
  roundName: string;
  name: string;
  isScore: boolean | null;
  coInnovations: InnovationCoInnovationRequest[];
  submitted: boolean;
  /** Đã nộp mà còn trong hạn nộp: sửa được, lưu xong vẫn là đã nộp. */
  editableSubmitted: boolean;
  templates: Record<FormType, FormTemplateDetailResponse>;
  saved: Partial<Record<FormType, MarkerFormValues>>;
  contexts: Partial<Record<FormType, SourceContext>>;
}

/** The round's Mẫu 1 / Mẫu 2 (v3, configured, activated); with an innovation: its name and the values its files were made from. */
async function loadSetup(innovationId?: string, roundId?: string): Promise<Setup> {
  const innovation = innovationId ? (await innovationApi.getById(innovationId)).data.result : null;
  const round = innovation
    ? innovation.innovationRoundResponse
    : (await innovationApi.acceptingRounds()).data.result.find((r) => r.id === roundId);
  if (!round?.id) throw new Error(NO_ROUND);
  const list = (await formTemplateApi.getByRound(round.id)).data.result;
  const templates = {} as Record<FormType, FormTemplateDetailResponse>;
  const missing: string[] = [];
  const inactive: string[] = [];
  for (const f of FORMS) {
    const candidates = list.filter(
      (t) => t.engineVersion === "v3" && (t.templateType ?? "").toUpperCase() === f.type && t.fieldCount > 0,
    );
    // chỉ biểu mẫu đã kích hoạt mới tạo được văn bản (server từ chối bản nháp)
    const pick = candidates.find((t) => t.status === "ACTIVE");
    if (pick) templates[f.type] = (await formTemplateApi.getById(pick.id)).data.result;
    else if (candidates.length) inactive.push(f.label);
    else missing.push(f.label);
  }
  if (missing.length)
    throw new Error(
      `Đợt "${round.name}" chưa có biểu mẫu ${missing.join(", ")} được cấu hình. Vui lòng liên hệ quản trị viên.`,
    );
  if (inactive.length)
    throw new Error(
      `Biểu mẫu ${inactive.join(", ")} của đợt "${round.name}" chưa được kích hoạt. Vui lòng liên hệ quản trị viên.`,
    );
  const saved: Setup["saved"] = {};
  const contexts: Setup["contexts"] = {};
  if (innovationId) {
    const docs = (await innovationApi.documents(innovationId)).data.result;
    await Promise.all(
      FORMS.map(async (f) => {
        const doc = docs.find((d) => d.templateId === templates[f.type].id);
        if (doc) {
          const input = (await markerTemplateApi.savedInput(doc.templateId!, doc.id)).data.result;
          saved[f.type] = input.values;
          contexts[f.type] = input.context;
        }
      }),
    );
  }
  return {
    roundId: round.id,
    roundName: round.name,
    name: innovation?.innovationName ?? "",
    isScore: innovation?.isScore ?? null,
    coInnovations: innovation?.coInnovations ?? [],
    submitted: !!innovation && innovation.status !== "DRAFT",
    templates,
    saved,
    contexts,
    editableSubmitted:
      innovation?.status === "SUBMITTED" && !!innovationId && (await innovationApi.canEdit(innovationId)).data.result,
  };
}

/**
 * "Đăng ký sáng kiến": thông tin chung, rồi Mẫu 1 và Mẫu 2 điền theo biểu mẫu của đợt (không xem trước Word).
 * "Nộp hồ sơ" tạo sáng kiến, tạo cả hai file và nộp. Có `innovationId` thì cùng các bước đó để sửa bản nháp,
 * hoặc bài đã nộp khi chưa qua hạn nộp (vẫn ở trạng thái đã nộp); qua hạn thì bị khóa.
 */
const NO_ROUND = "Hiện không có đợt sáng kiến nào đang nhận hồ sơ.";
const blocked = (message: string) => (
  <p
    role="alert"
    data-wizard-blocked
    className="m-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
  >
    {message}
  </p>
);

/** Hôm nay không đợt nào nhận hồ sơ: báo các đợt đã công bố sẽ mở sau, và khi nào. */
function NoOpenRound() {
  const upcoming = useQuery({
    queryKey: ["upcoming-rounds"],
    queryFn: async () => (await innovationRoundApi.getAll({ status: "ACTIVE", size: 20 })).data.result?.content ?? [],
    retry: false,
  });
  const today = new Date().toISOString().slice(0, 10);
  const later = (upcoming.data ?? [])
    .filter((r) => r.startDate && r.startDate.slice(0, 10) > today)
    .sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""));
  const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "");
  return (
    <div
      role="alert"
      data-wizard-blocked
      className="m-6 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <p className="font-medium">{NO_ROUND}</p>
      {later.length > 0 && (
        <ul className="list-disc space-y-1 pl-5">
          {later.map((r) => (
            <li key={r.id}>
              <strong>{r.name}</strong> sẽ bắt đầu từ ngày {day(r.startDate)}.
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Wizard đăng ký / sửa sáng kiến (thông tin chung, Mẫu 1, Mẫu 2, nộp). */
export function InnovationFormWizard({ innovationId }: { innovationId?: string }) {
  // sáng kiến mới vào một đợt đang nhận hồ sơ; nhiều đợt cùng mở thì tác giả chọn một
  const rounds = useQuery({
    queryKey: ["accepting-rounds"],
    queryFn: async () => (await innovationApi.acceptingRounds()).data.result ?? [],
    enabled: !innovationId,
    retry: false,
    gcTime: 0,
  });
  const [picked, setPicked] = useState<string>();
  const roundId = innovationId ? undefined : (picked ?? (rounds.data?.length === 1 ? rounds.data[0].id : undefined));
  const setup = useQuery({
    queryKey: ["innovation-form-setup", innovationId ?? "new", roundId],
    queryFn: () => loadSetup(innovationId, roundId),
    enabled: !!innovationId || !!roundId,
    retry: false,
    gcTime: 0,
  });

  if (!innovationId) {
    if (rounds.isPending)
      return (
        <p role="status" className="p-6 text-sm text-slate-600">
          Đang tải đợt sáng kiến…
        </p>
      );
    if (rounds.isError) return blocked(getErrorMessage(rounds.error, COMMON_UI_MESSAGES.formTemplateOpenFailed));
    if (!rounds.data.length) return <NoOpenRound />;
    if (rounds.data.length > 1 && !picked)
      return (
        <main className="w-full min-w-0 space-y-5 p-4">
          <PageHeader {...pageHeading("createInnovation")} />
          <section className="max-w-xl space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <Label htmlFor="wizard-round">Đợt sáng kiến *</Label>
            <Select onValueChange={setPicked}>
              <SelectTrigger id="wizard-round">
                <SelectValue placeholder="Chọn đợt" />
              </SelectTrigger>
              <SelectContent>
                {rounds.data.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>
        </main>
      );
  }
  if (setup.isPending)
    return (
      <p role="status" className="p-6 text-sm text-slate-600">
        Đang tải biểu mẫu của đợt…
      </p>
    );
  if (setup.isError) return blocked(getErrorMessage(setup.error, COMMON_UI_MESSAGES.formTemplateOpenFailed));
  if (setup.data.submitted && !setup.data.editableSubmitted)
    return blocked("Sáng kiến đã nộp và đã quá hạn nộp (hoặc đã vào hội đồng) nên không chỉnh sửa được nữa.");
  return <Wizard setup={setup.data} innovationId={innovationId} />;
}

interface WizardDraft {
  step: number;
  name: string;
  isScore: Setup["isScore"];
  coInnovations: Setup["coInnovations"];
  values: Partial<Record<FormType, MarkerFormValues>>;
  contexts: Setup["contexts"];
  createdId?: string;
  dirty: Partial<Record<FormType, boolean>>;
}

function Wizard({ setup, innovationId }: { setup: Setup; innovationId?: string }) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const user = useOptionalAuth()?.user;
  // phần đang nhập dở được lưu ở trình duyệt: rời trang rồi quay lại vẫn còn (xoá khi đã lưu / nộp lên máy chủ)
  const localKey = draftKey(user?.id, `innovation:${innovationId ?? `new:${setup.roundId}`}`);
  const [restored, setRestored] = useState(() => readDraft<WizardDraft>(localKey));
  const start = restored?.value;
  const [step, setStep] = useState(start?.step ?? 0);
  const [name, setName] = useState(start?.name ?? setup.name);
  const [isScore, setIsScore] = useState(start ? start.isScore : setup.isScore);
  const [coInnovations, setCoInnovations] = useState(start?.coInnovations ?? setup.coInnovations);
  const [values, setValues] = useState<Partial<Record<FormType, MarkerFormValues>>>(start?.values ?? setup.saved);
  const [contexts, setContexts] = useState(start?.contexts ?? setup.contexts);
  const [createdId, setCreatedId] = useState(innovationId ?? start?.createdId);
  /** Mẫu đã sửa mà chưa lưu (Lưu nháp gửi lại các mẫu này). */
  const [dirty, setDirty] = useState<Partial<Record<FormType, boolean>>>(start?.dirty ?? {});
  const discardLocal = useAutoSaveDraft<WizardDraft>(
    localKey,
    { step, name, isScore, coInnovations, values, contexts, createdId, dirty },
    { isEmpty: (d) => !d.name.trim() && !d.createdId && Object.keys(d.values ?? {}).length === 0 },
  );
  const startOver = () => {
    discardLocal();
    setRestored(null);
    setStep(0);
    setName(setup.name);
    setIsScore(setup.isScore);
    setCoInnovations(setup.coInnovations);
    setValues(setup.saved);
    setContexts(setup.contexts);
    setDirty({});
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formBox = useRef<HTMLDivElement>(null);
  const form = step > 0 ? FORMS[step - 1] : null;
  const steps = ["Tên sáng kiến", ...FORMS.map((item) => setup.templates[item.type].name)];

  const submit = async (all: Record<FormType, MarkerFormValues>, sourceContexts: Setup["contexts"]) => {
    setBusy(true);
    setError("");
    try {
      const body = {
        innovationRoundId: setup.roundId,
        innovationName: name.trim(),
        isScore: isScore!,
        coInnovations,
        action: "DRAFT",
      };
      let id = createdId;
      if (id) await innovationApi.update(id, body);
      else {
        id = (await innovationApi.create(body)).data.result.id;
        setCreatedId(id); // thử lại sau khi lỗi thì tiếp tục với sáng kiến này, không tạo mới
      }
      for (const f of FORMS) {
        const t = setup.templates[f.type];
        await innovationApi.generateDocument({
          innovationId: id,
          formTemplateId: t.id,
          templateVersionId: t.version!.id,
          formData: all[f.type],
          context: sourceContexts[f.type],
        });
      }
      if (!setup.submitted) await innovationApi.submit(id);
      await cache.invalidateQueries();
      discardLocal();
      toast.success(setup.submitted ? "Đã lưu thay đổi hồ sơ đã nộp" : COMMON_UI_MESSAGES.innovationDossierSubmitted);
      navigate(`/innovations/${id}`);
    } catch (e) {
      const message = getErrorMessage(e, COMMON_UI_MESSAGES.innovationDossierSubmitFailed);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const saveStep = async (v: MarkerFormValues, context?: SourceContext) => {
    const sourceContexts = { ...contexts, [form!.type]: context };
    setContexts(sourceContexts);
    const all = { ...values, [form!.type]: v } as Record<FormType, MarkerFormValues>;
    setValues(all);
    if (step < FORMS.length) {
      const template = setup.templates[form!.type];
      setBusy(true);
      try {
        await innovationApi.generateDocument({
          innovationId: createdId!,
          formTemplateId: template.id,
          templateVersionId: template.version!.id,
          formData: v,
          context,
        });
        setDirty((d) => ({ ...d, [form!.type]: false }));
        setStep(step + 1);
      } finally {
        setBusy(false);
      }
    } else await submit(all, sourceContexts);
  };

  /** "Lưu nháp": lưu thông tin chung và phần đang điền dở của Mẫu 1 / Mẫu 2 (không bắt đủ ô bắt buộc); nút "Lưu nháp" xong thì về "Sáng kiến của tôi".
   *  Trả id sáng kiến (undefined: chưa lưu được). quiet: không báo "Đã lưu" (dùng trước khi AI kiểm tra). */
  const saveDraft = async (quiet = false): Promise<string | undefined> => {
    if (!name.trim() || isScore === null) {
      setStep(0);
      setError("Nhập tên sáng kiến và chọn loại sáng kiến để lưu nháp.");
      return;
    }
    if (coInnovations.some((co) => !co.coInnovatorFullName.trim())) {
      setStep(0);
      setError("Vui lòng nhập họ tên đồng tác giả hoặc xóa dòng còn trống.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const body = {
        innovationRoundId: setup.roundId,
        innovationName: name.trim(),
        isScore: isScore!,
        coInnovations,
        action: "DRAFT",
      };
      let id = createdId;
      if (id) await innovationApi.update(id, body);
      else {
        id = (await innovationApi.create(body)).data.result.id;
        setCreatedId(id);
      }
      for (const f of FORMS) {
        if (!dirty[f.type]) continue;
        const t = setup.templates[f.type];
        await innovationApi.generateDocument({
          innovationId: id,
          formTemplateId: t.id,
          templateVersionId: t.version!.id,
          formData: values[f.type] ?? {},
          context: contexts[f.type],
          draft: true,
        });
      }
      setDirty({});
      await cache.invalidateQueries();
      if (!quiet) {
        discardLocal();
        toast.success("Đã lưu bản nháp. Bạn có thể điền tiếp sau ở Sáng kiến của tôi.");
      }
      return id;
    } catch (e) {
      setError(getErrorMessage(e, "Không lưu được bản nháp."));
    } finally {
      setBusy(false);
    }
  };

  // AI kiểm tra trùng trước khi nộp: lưu nháp (kể cả mẫu đang điền) rồi kiểm tra; nộp rồi thì không sửa được nữa
  const draftCheck = useDraftCheck(() => saveDraft(true));
  const [showCheck, setShowCheck] = useState(false);

  // the form validates on submit; its own "Tạo & tải Word" button is hidden, the wizard buttons submit it
  const next = async () => {
    if (step === 0) {
      if (!name.trim()) return setError("Vui lòng nhập tên sáng kiến.");
      if (isScore === null) return setError("Vui lòng chọn có chấm điểm hoặc không chấm điểm.");
      if (coInnovations.some((co) => !co.coInnovatorFullName.trim()))
        return setError("Vui lòng nhập họ tên đồng tác giả hoặc xóa dòng còn trống.");
      setError("");
      setBusy(true);
      try {
        const body = {
          innovationRoundId: setup.roundId,
          innovationName: name.trim(),
          isScore: isScore!,
          coInnovations,
          action: "DRAFT",
        };
        if (createdId) await innovationApi.update(createdId, body);
        else setCreatedId((await innovationApi.create(body)).data.result.id);
        setStep(1);
      } catch {
        setError("Không lưu được thông tin sáng kiến. Vui lòng thử lại.");
      } finally {
        setBusy(false);
      }
      return;
    }
    formBox.current?.querySelector("form")?.requestSubmit();
  };

  return (
    <main className="w-full min-w-0 space-y-5 p-4" data-innovation-wizard>
      <PageHeader
        title={innovationId ? "Sửa sáng kiến" : pageTitle("createInnovation")}
        breadcrumbs={
          innovationId ? pageCrumbs("myInnovations", { label: "Sửa sáng kiến" }) : pageCrumbs("createInnovation")
        }
        actions={
          <>
            <p className="text-sm text-slate-600">Đợt: {setup.roundName}</p>
            <RoundGuideButton roundId={setup.roundId} />
          </>
        }
      />
      {restored && <DraftRestoredNote at={restored.at} onDiscard={startOver} />}
      <ol className="flex flex-wrap gap-2" aria-label="Các bước">
        {steps.map((label, i) => (
          <li
            key={i}
            aria-current={i === step ? "step" : undefined}
            className={`max-w-full break-words rounded-lg px-3 py-2 text-sm ${i === step ? "bg-[#21409A] font-semibold text-white" : i < step ? "bg-blue-100 text-[#21409A]" : "bg-slate-100 text-slate-500"}`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>
      {error && (
        <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {step === 0 && (
        <section className="space-y-5 rounded-xl border bg-white p-4">
          <label className="block space-y-1 text-sm font-medium text-[#21409A]">
            Tên sáng kiến *
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nhập tên sáng kiến" />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[#21409A]">Loại sáng kiến *</legend>
            <div className="flex flex-wrap gap-5">
              {[
                { value: true, label: "Có chấm điểm" },
                { value: false, label: "Không chấm điểm" },
              ].map((option) => (
                <label key={String(option.value)} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="scoring"
                    checked={isScore === option.value}
                    onChange={() => setIsScore(option.value)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          <CoauthorEditor value={coInnovations} onChange={setCoInnovations} authorId={user?.id} />
        </section>
      )}
      {form && (
        <div ref={formBox} className="[&_button[type=submit]]:hidden">
          {hasDynamicSources(setup.templates[form.type].version?.fieldsV2Json ?? []) ? (
            <DynamicTemplateForm
              key={form.type}
              templateId={setup.templates[form.type].id}
              versionId={setup.templates[form.type].version!.id}
              fields={(setup.templates[form.type].version!.fieldsV2Json ?? []).filter((f) => !isUnitSignature(f))}
              initialValues={values[form.type] ?? {}}
              initialContext={{ ...contexts[form.type], innovationId: createdId, roundId: setup.roundId }}
              roundId={setup.roundId}
              fixedContext
              sampleButton
              onChange={(v) => {
                setValues((cur) => ({ ...cur, [form.type]: v }));
                setDirty((d) => ({ ...d, [form.type]: true }));
              }}
              // "Lưu nháp" gửi kèm ngữ cảnh này — thiếu rowBindings thì các ô nhập tay của bảng tác giả bị bỏ
              onContextChange={(c) => setContexts((cur) => ({ ...cur, [form.type]: c }))}
              onSubmit={saveStep}
            />
          ) : (
            <MarkerTemplateForm
              key={form.type}
              fields={(setup.templates[form.type].version?.fieldsV2Json ?? []).filter((f) => !isUnitSignature(f))}
              initialValues={values[form.type] ?? {}}
              prefill={{ user, innovation: { innovationName: name.trim(), isScore: isScore ?? false, coInnovations } }}
              sampleButton
              onChange={(v) => {
                setValues((cur) => ({ ...cur, [form.type]: v }));
                setDirty((d) => ({ ...d, [form.type]: true }));
              }}
              onSubmit={saveStep}
            />
          )}
        </div>
      )}

      <div className="flex justify-between gap-2">
        <Button variant="outline" disabled={busy} onClick={() => (step === 0 ? navigate(-1) : setStep(step - 1))}>
          {step === 0 ? "Huỷ" : "Quay lại"}
        </Button>
        <div className="flex gap-2">
          {step === FORMS.length && !setup.submitted && (
            <DraftCheckButton
              pending={draftCheck.isPending}
              onClick={() => draftCheck.mutate(undefined, { onSuccess: (r) => r && setShowCheck(true) })}
            />
          )}
          {!setup.submitted && (
            <Button
              variant="soft"
              disabled={busy}
              onClick={async () => {
                if (await saveDraft()) navigate("/innovations");
              }}
            >
              Lưu nháp
            </Button>
          )}
          <Button className="bg-[#21409A] text-white" disabled={busy} onClick={next}>
            {busy ? "Đang xử lý…" : step < FORMS.length ? "Tiếp" : setup.submitted ? "Lưu thay đổi" : "Nộp hồ sơ"}
          </Button>
        </div>
      </div>
      {showCheck && draftCheck.data && (
        <Dialog open onOpenChange={(open) => !open && setShowCheck(false)}>
          <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Sáng kiến tương tự (AI)</DialogTitle>
              <DialogDescription>
                3 sáng kiến gần nhất trong số sáng kiến đã nộp cùng đợt và sáng kiến đã được công nhận. AI không kết
                luận trùng — bấm So sánh để tự đối chiếu. Kết quả không được lưu.
              </DialogDescription>
            </DialogHeader>
            <DraftCheckResult innovationId={draftCheck.data.id} candidates={draftCheck.data.candidates} />
          </DialogContent>
        </Dialog>
      )}
    </main>
  );
}
