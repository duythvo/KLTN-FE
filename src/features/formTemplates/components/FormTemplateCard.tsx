import type { ReactNode } from "react";
import { Building2, CalendarDays, Layers, User } from "lucide-react";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";
import { templateAppearance } from "../templateAppearance";

/** Thẻ hiển thị một biểu mẫu (loại, tên, đối tượng) kèm các nút hành động. */
export function FormTemplateCard({ template, actions }: { template: FormTemplateListResponse; actions?: ReactNode }) {
  const { Icon, iconClassName, cardClassName } = templateAppearance(template.templateType);
  const audience =
    !template.targetAudience || template.targetAudience === "ALL" ? "Tất cả đối tượng" : template.targetAudience;
  const AudienceIcon = /đơn vị|khoa|viện|phòng/i.test(audience) ? Building2 : User;
  const created = template.createdAt ? new Date(template.createdAt) : null;
  const dateLabel = created && !Number.isNaN(created.getTime()) ? created.toLocaleDateString("vi-VN") : null;
  return (
    <article
      className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-xl border bg-white p-4 transition-colors sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-5 sm:py-4 ${cardClassName}`}
    >
      <div aria-hidden="true" className={`flex size-12 items-center justify-center rounded-full ${iconClassName}`}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <h3 className="break-words text-base font-semibold leading-relaxed text-primary">{template.name}</h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm leading-relaxed text-slate-600">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <AudienceIcon aria-hidden="true" className="size-4 shrink-0" />
            <span className="break-words">{audience}</span>
          </span>
          {dateLabel && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays aria-hidden="true" className="size-4" />
              <time dateTime={template.createdAt}>{dateLabel}</time>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Layers aria-hidden="true" className="size-4" />
            {template.fieldCount ?? 0} trường
          </span>
        </div>
      </div>
      {actions && (
        <div className="col-span-2 flex flex-wrap items-center justify-end gap-2 sm:col-span-1 sm:flex-nowrap">
          {actions}
        </div>
      )}
    </article>
  );
}
