import { describe, expect, it } from "vitest";
import { markerFormSchema, valueIssues } from "../../src/features/formTemplates/markerFormValidation";
import { spreadsheetRows } from "../../src/features/formTemplates/markerTableSpreadsheet";
import type { FieldSchema } from "../../src/services/formTemplate.types";
const field = (name: string, type: FieldSchema["type"], required = true): FieldSchema => ({name,label:name,type,required,confidence:1});
describe("typed marker forms", () => {
  it("keeps telephone/ID leading zeroes, ISO dates and exact currency strings", () => {
    const schema=markerFormSchema([field("phone","tel"),field("id","idNumber"),field("date","date"),field("count","number"),field("money","currency")]);
    const result=schema.parse({phone:"0901234567",id:"001234567890",date:"2024-02-29",count:"3",money:"123456789012345.67"});
    expect(result).toEqual({phone:"0901234567",id:"001234567890",date:"2024-02-29",count:3,money:"123456789012345.67"});
  });
  it.each(["2025-02-29","2025-13-01","31/12/2025"])("rejects invalid date %s", date => expect(markerFormSchema([field("date","date")]).safeParse({date}).success).toBe(false));
  it("checks required booleans, options, patterns and each table cell", () => {
    const fields=[field("agree","checkbox"),{...field("choice","radio"),options:["A","B"]},{...field("code","text"),pattern:"^[A-Z]{3}$"},{...field("rows","table"),columns:[field("email","email")]}];
    const issues=valueIssues(fields,{agree:false,choice:"C",code:"ab",rows:[{email:"bad"}]});
    expect(issues.map(i=>i.path.join("."))).toEqual(["agree","choice","code","rows.0.email"]);
  });
  it("permits missing optional signatures but rejects non-image URLs", () => {
    expect(markerFormSchema([field("sign","signature",false)]).safeParse({}).success).toBe(true);
    expect(markerFormSchema([field("sign","signature")]).safeParse({sign:"https://example.com/image.png"}).success).toBe(false);
  });
  it("imports Excel by column identity and preserves identifiers", () => {
    const schema={...field("rows","table"),columns:[field("id","idNumber"),field("email","email")]};
    expect(spreadsheetRows(schema,[["email","id"],["a@example.com","001234567890"]])).toEqual([{id:"001234567890",email:"a@example.com"}]);
    expect(()=>spreadsheetRows(schema,[["wrong"],["x"]])).toThrow("thiếu cột");
  });
});

describe("precise display and required whitespace", () => {
  it("formats large decimal strings without losing digits", async () => {
    const {formatVietnameseDecimal} = await import("../../src/features/formTemplates/markerFormValidation");
    expect(formatVietnameseDecimal("9007199254740993.50")).toBe("9.007.199.254.740.993,50");
  });
  it("rejects whitespace for required text", async () => {
    const {valueIssues} = await import("../../src/features/formTemplates/markerFormValidation");
    expect(valueIssues([{name:"name",label:"Name",type:"text",required:true,confidence:1}], {name:"   "})).toHaveLength(1);
  });
});
