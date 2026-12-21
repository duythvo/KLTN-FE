import type { FormTemplateListResponse } from "@/services/formTemplate.types";

const audienceKey = (value: string) =>
  value
    .replace(/\s*\/\s*/g, "/")
    .trim()
    .toLocaleLowerCase("vi");

/** Keyword (name, type, file) and audience filter shared by the template lists and pickers. */
export function filterTemplates(templates: FormTemplateListResponse[], keyword: string, audience: string) {
  const query = keyword.trim().toLocaleLowerCase("vi");
  return templates.filter(
    (template) =>
      (audience === "ALL" || audienceKey(template.targetAudience || "ALL") === audienceKey(audience)) &&
      (!query ||
        [template.name, template.templateType, template.originalFileName].some((value) =>
          value?.toLocaleLowerCase("vi").includes(query),
        )),
  );
}
