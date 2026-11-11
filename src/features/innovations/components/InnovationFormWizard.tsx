import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { formTemplateApi } from "@/features/formTemplates/api";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import type { MarkerFormValues } from "@/features/formTemplates/markerFormValidation";
import type { FormTemplateDetailResponse } from "@/services/formTemplate.types";
import { useOptionalAuth } from "@/context/AuthContext";
import { innovationApi } from "../api";

const FORMS = [{ type: "MAU_1", label: "Mẫu 1" }, { type: "MAU_2", label: "Mẫu 2" }] as const;
type FormType = (typeof FORMS)[number]["type"];
const STEPS = ["Thông tin chung", "Mẫu 1", "Mẫu 2"];

interface Setup {
  roundId: string;
  roundName: string;
  name: string;
  submitted: boolean;
  templates: Record<FormType, FormTemplateDetailResponse>;
  saved: Partial<Record<FormType, MarkerFormValues>>;
}

/** The round's Mẫu 1 / Mẫu 2 (v3, configured); with an innovation: its name and the values its files were made from. */
async function loadSetup(innovationId?: string): Promise<Setup> {
  const innovation = innovationId ? (await innovationApi.getById(innovationId)).data.result : null;
  const round = innovation ? innovation.innovationRoundResponse : (await innovationApi.checkActiveRound()).data.result;
  if (!round?.id) throw new Error("Hiện không có đợt sáng kiến nào đang nhận hồ sơ.");
  const list = (await formTemplateApi.getByRound(round.id)).data.result;
  const templates = {} as Record<FormType, FormTemplateDetailResponse>;
  const missing: string[] = [];
  for (const f of FORMS) {
    const candidates = list.filter((t) => t.engineVersion === "v3" && (t.templateType ?? "").toUpperCase() === f.type && t.fieldCount > 0);
    const pick = candidates.find((t) => t.status === "ACTIVE") ?? candidates[0];
    if (pick) templates[f.type] = (await formTemplateApi.getById(pick.id)).data.result;
    else missing.push(f.label);
  }
  if (missing.length) throw new Error(`Đợt "${round.name}" chưa có biểu mẫu ${missing.join(", ")} được cấu hình. Vui lòng liên hệ quản trị viên.`);
  const saved: Setup["saved"] = {};
  if (innovationId) {
    const docs = (await innovationApi.documents(innovationId)).data.result;
    for (const f of FORMS) {
      const doc = docs.find((d) => d.templateId === templates[f.type].id);
      if (doc) saved[f.type] = (await markerTemplateApi.savedInput(doc.templateId!, doc.id)).data.result.values;
    }
  }
  return {
    roundId: round.id, roundName: round.name, name: innovation?.innovationName ?? "",
    submitted: innovation?.status === "SUBMITTED", templates, saved,
  };
}

/**
 * "Đăng ký sáng kiến": general information, then Mẫu 1 and Mẫu 2 filled with the round's templates (no Word preview).
 * "Nộp hồ sơ" creates the innovation, generates both files and submits it. With `innovationId` the same steps edit a
 * draft or submitted innovation; the server refuses once the round leaves its submission phase.
 */
export function InnovationFormWizard({ innovationId }: { innovationId?: string }) {
  const setup = useQuery({ queryKey: ["innovation-form-setup", innovationId ?? "new"], queryFn: () => loadSetup(innovationId), retry: false, gcTime: 0 });
  if (setup.isPending) return <p role="status" className="p-6 text-sm text-slate-600">Đang tải biểu mẫu của đợt…</p>;
  if (setup.isError) return <p role="alert" data-wizard-blocked className="m-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{setup.error.message}</p>;
  return <Wizard setup={setup.data} innovationId={innovationId} />;
}

function Wizard({ setup, innovationId }: { setup: Setup; innovationId?: string }) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const user = useOptionalAuth()?.user;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(setup.name);
  const [values, setValues] = useState<Partial<Record<FormType, MarkerFormValues>>>(setup.saved);
  const [createdId, setCreatedId] = useState(innovationId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formBox = useRef<HTMLDivElement>(null);
  const form = step > 0 ? FORMS[step - 1] : null;

  const submit = async (all: Record<FormType, MarkerFormValues>) => {
    setBusy(true);
    setError("");
    try {
      const body = { innovationRoundId: setup.roundId, innovationName: name.trim(), action: "DRAFT" };
      let id = createdId;
      if (id) await innovationApi.update(id, body);
      else {
        id = (await innovationApi.create(body)).data.result.id;
        setCreatedId(id); // a retry after a failure goes on with this innovation, not a new one
      }
      for (const f of FORMS) {
        const t = setup.templates[f.type];
        await innovationApi.generateDocument({ innovationId: id, formTemplateId: t.id, templateVersionId: t.version!.id, formData: all[f.type] });
      }
      if (!setup.submitted) await innovationApi.submit(id);
      await cache.invalidateQueries();
      toast.success(setup.submitted ? "Đã cập nhật hồ sơ sáng kiến." : "Đã nộp hồ sơ sáng kiến.");
      navigate(`/innovations/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không nộp được hồ sơ.");
    } finally {
      setBusy(false);
    }
  };

  // the form validates on submit; its own "Tạo & tải Word" button is hidden, the wizard buttons submit it
  const next = () => {
    if (step === 0) {
      if (!name.trim()) return setError("Vui lòng nhập tên sáng kiến.");
      setError("");
      return setStep(1);
    }
    formBox.current?.querySelector("form")?.requestSubmit();
  };

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-4" data-innovation-wizard>
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{innovationId ? "Chỉnh sửa hồ sơ sáng kiến" : "Đăng ký sáng kiến mới"}</h1>
        <p className="text-sm text-slate-600">Đợt: {setup.roundName}</p>
      </div>
      <ol className="flex flex-wrap gap-2" aria-label="Các bước">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined}
            className={`rounded-full px-3 py-1 text-sm ${i === step ? "bg-[#21409A] font-semibold text-white" : i < step ? "bg-blue-100 text-[#21409A]" : "bg-slate-100 text-slate-500"}`}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {step === 0 && (
        <label className="block space-y-1 rounded-xl border bg-white p-4 text-sm font-medium text-slate-700">
          Tên sáng kiến *
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nhập tên sáng kiến" />
        </label>
      )}
      {form && (
        <div ref={formBox} className="[&_button[type=submit]]:hidden">
          <MarkerTemplateForm
            key={form.type}
            fields={setup.templates[form.type].version?.fieldsV2Json ?? []}
            initialValues={values[form.type] ?? {}}
            prefill={{ user, innovation: { innovationName: name.trim() } }}
            onChange={(v) => setValues((cur) => ({ ...cur, [form.type]: v }))}
            onSubmit={async (v) => {
              const all = { ...values, [form.type]: v } as Record<FormType, MarkerFormValues>;
              setValues(all);
              if (step < FORMS.length) setStep(step + 1);
              else await submit(all);
            }}
          />
        </div>
      )}

      <div className="flex justify-between gap-2">
        <Button variant="outline" disabled={busy} onClick={() => (step === 0 ? navigate(-1) : setStep(step - 1))}>{step === 0 ? "Huỷ" : "Quay lại"}</Button>
        <Button className="bg-[#21409A] text-white" disabled={busy} onClick={next}>
          {busy ? "Đang nộp hồ sơ…" : step < FORMS.length ? "Tiếp" : setup.submitted ? "Lưu thay đổi" : "Nộp hồ sơ"}
        </Button>
      </div>
    </main>
  );
}
