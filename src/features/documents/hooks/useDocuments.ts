import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { documentApi } from "../api";
import type { DocumentGenerateRequest } from "@/services/document.types";
import { getStoredToken } from "@/lib/axios";
import { toast } from "sonner";

// ─── Query Keys ──────────────────────────────────────────────────────────────

export const documentKeys = {
  all: ["documents"] as const,
  instance: (id: string) => [...documentKeys.all, "instance", id] as const,
  instanceList: (templateId: string) =>
    [...documentKeys.all, "instances", templateId] as const,
};

// ─── Generate document (existing flow) ───────────────────────────────────────

export function useGenerateDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (request: DocumentGenerateRequest) =>
      documentApi.generate(request),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["innovations"] });
    },
  });
}

// ─── Fetch a document instance (for re-editing) ─────────────────────────────

export function useDocumentInstance(instanceId: string) {
  return useQuery({
    queryKey: documentKeys.instance(instanceId),
    queryFn: async () => {
      const res = await documentApi.getInstance(instanceId);
      return res.data.result;
    },
    enabled: !!instanceId,
  });
}

// ─── List instances for a template ──────────────────────────────────────────

export function useDocumentInstances(templateId: string) {
  return useQuery({
    queryKey: documentKeys.instanceList(templateId),
    queryFn: async () => {
      const res = await documentApi.listInstances(templateId);
      return res.data.result;
    },
    enabled: !!templateId,
  });
}

// ─── Update instance (re-submit form → new version) ─────────────────────────

export function useUpdateInstance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      instanceId,
      formData,
    }: {
      instanceId: string;
      formData: FormData;
    }) => documentApi.updateInstance(instanceId, formData),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({
        queryKey: documentKeys.instance(variables.instanceId),
      });
      qc.invalidateQueries({ queryKey: ["innovations"] });
    },
  });
}

// ─── Download helpers ────────────────────────────────────────────────────────

/**
 * Download a generated document via the existing /api/documents/{id}/download endpoint.
 * Uses fetch with Authorization header since the browser doesn't send JWT automatically.
 */
export async function downloadDocument(documentId: string, fileName: string) {
  try {
    const url = documentApi.getDownloadUrl(documentId);
    const token = getStoredToken();

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) throw new Error("Network response was not ok");

    const blob = await response.blob();
    triggerBlobDownload(blob, fileName || "document.docx");
  } catch (error) {
    console.error("Download failed:", error);
    toast.error("Tải file thất bại");
  }
}

/**
 * Download a document instance in a specific format (docx or pdf).
 */
export async function downloadInstance(
  instanceId: string,
  format: "docx" | "pdf",
  fileName: string
) {
  try {
    const res = await documentApi.downloadInstance(instanceId, format);
    const blob = new Blob([res.data], {
      type:
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    const ext = format === "pdf" ? ".pdf" : ".docx";
    const baseName = fileName.replace(/\.\w+$/, "");
    triggerBlobDownload(blob, `${baseName}${ext}`);
  } catch (error) {
    console.error("Download failed:", error);
    toast.error("Tải file thất bại");
  }
}

/**
 * Utility: create a temporary anchor and trigger a download from a Blob.
 */
function triggerBlobDownload(blob: Blob, fileName: string) {
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(downloadUrl);
}
