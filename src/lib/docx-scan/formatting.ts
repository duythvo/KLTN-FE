import type { FieldSchema } from "../../services/formTemplate.types";
export function newFieldFormatting(field:FieldSchema):FieldSchema {
  if(field.type==="table")return {...field,columns:field.columns?.map(newFieldFormatting)};
  if(field.type==="image"||field.type==="signature")return field;
  return {...field,textStyle:field.textStyle??{fontSizePt:13,lineSpacing:1.15}};
}
