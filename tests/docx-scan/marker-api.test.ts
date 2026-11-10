import { beforeEach, describe, expect, it, vi } from "vitest";
import { markerTemplateApi, markerTemplateMultipart } from "../../src/features/formTemplates/markerApi";
import { apiClient } from "../../src/lib/axios";
import type { MarkerTemplateSaveRequest } from "../../src/services/formTemplate.types";

vi.mock("../../src/lib/axios", () => ({ apiClient: { post: vi.fn(), get: vi.fn() } }));
const metadata: MarkerTemplateSaveRequest = {
  name: "Template", engineVersion: "v3", schemaVersion: 2,
  fields: [{ name: "signer", label: "Tác giả", type: "signature", confidence: 1 }],
};
const original = new File([new Uint8Array([1, 2, 3])], "original.docx");
const compiled = new Blob([new Uint8Array([4, 5])]);
const readText = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsText(blob);
});

describe("marker template API", () => {
  beforeEach(() => vi.clearAllMocks());
  it("sends a JSON schema part and two independent files without preview HTML", async () => {
    const form = markerTemplateMultipart(metadata, original, compiled);
    const json = form.get("metadata") as File;
    expect(json.type).toBe("application/json");
    expect(JSON.parse(await readText(json))).toEqual(metadata);
    expect((form.get("original") as File).name).toBe("original.docx");
    expect((form.get("original") as File).size).toBe(3);
    expect((form.get("compiled") as File).name).toBe("compiled.docx");
    expect((form.get("compiled") as File).size).toBe(2);
    expect(Array.from(form.keys())).toEqual(["metadata", "original", "compiled"]);
  });
  it("uses distinct create, version and immutable-file routes", () => {
    markerTemplateApi.create(metadata, original, compiled);
    expect(apiClient.post).toHaveBeenLastCalledWith("/api/form-templates/marker", expect.any(FormData));
    markerTemplateApi.addVersion("template", metadata, original, compiled);
    expect(apiClient.post).toHaveBeenLastCalledWith("/api/form-templates/template/marker-versions", expect.any(FormData));
    markerTemplateApi.download("template", "version", "original");
    expect(apiClient.get).toHaveBeenLastCalledWith("/api/form-templates/template/marker-versions/version/original", { responseType: "blob" });
  });
});
