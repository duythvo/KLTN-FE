import { buildMau06Data, isWorkerForm, mau0102Blob } from "@/features/evaluation/exportDossier";
import { fillForm } from "@/features/evaluation/formTemplates";
import type { PreviewDoc } from "@/features/evaluation/components/DocumentPreviewDialog";
import type { PersonalEvaluationResponseDto } from "@/services/evaluation.types";

/** Hồ sơ kê khai của một người để xem: Mẫu 01/02, thêm Mẫu 6 khi đăng ký CSTĐCS (mục nhận xét lãnh đạo để trống). */
export async function declarationDocs(ev: PersonalEvaluationResponseDto): Promise<PreviewDoc[]> {
  const who = ev.personalId || ev.fullName;
  const worker = isWorkerForm(ev.formType);
  const docs: PreviewDoc[] = [{
    title: `${worker ? "Mẫu 02" : "Mẫu 01"} · ${ev.fullName}`, fileName: `${worker ? "02" : "01"}_${who}.docx`, kind: "docx",
    blob: (await mau0102Blob(ev)).blob,
  }];
  if ((ev.registeredTitles ?? []).includes("TITLE_CSTDCS")) docs.push({
    title: `Mẫu 6 · ${ev.fullName}`, fileName: `06_Bao_cao_CSTDCS_${who}.docx`, kind: "docx",
    blob: await fillForm("MAU_06_CSTDCS", buildMau06Data(ev), undefined, { evaluationId: ev.id }),
  });
  return docs;
}
