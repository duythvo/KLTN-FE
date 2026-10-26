import { create } from "zustand";
import type { TemplateFieldResponse } from "@/services/templateField.types";

export type VarType = "TEXT" | "NUMBER" | "DATE" | "IMAGE" | "TABLE";

export interface PendingSelection {
  selectedText: string;
  paragraphIndex: number;
  runIndex: number;
  startOffset: number;
  endOffset: number;
  // TABLE
  tableIndex?: number;
  tableRowIndex?: number;
}

export interface TableColumn {
  key: string;
  label: string;
  type: VarType;
}

export interface TemplateVariable {
  id: string;
  varKey: string;
  label: string;
  type: VarType;
  required: boolean;
  maxLength?: number;
  orderIndex: number;
  originalText?: string;
  replaceOriginal?: boolean;
  occurrenceIndex?: number;
  paragraphContextBefore?: string;
  paragraphContextAfter?: string;
  tableColumns?: TableColumn[];
}

interface TemplateEditorState {
  templateId: string | null;
  variables: TemplateVariable[];
  pendingSelection: PendingSelection | null;
  draftFields: TemplateFieldResponse[];

  setTemplateId: (id: string | null) => void;
  addPendingVariable: (sel: PendingSelection) => void;
  clearPendingSelection: () => void;
  setVariables: (vars: TemplateVariable[]) => void;
  addVariable: (variable: TemplateVariable) => void;
  removeVariable: (varKey: string) => void;
  reorderVariables: (fromIndex: number, toIndex: number) => void;
  addDraftField: (field: TemplateFieldResponse) => void;
  updateDraftField: (field: TemplateFieldResponse) => void;
  removeDraftField: (fieldId: string) => void;
  setDraftFields: (fields: TemplateFieldResponse[]) => void;
  clearDraftFields: () => void;
  reset: () => void;
}

const initialState = {
  templateId: null,
  variables: [],
  pendingSelection: null,
  draftFields: [],
};

export const useTemplateEditorStore = create<TemplateEditorState>((set) => ({
  ...initialState,

  setTemplateId: (id) => set({ templateId: id }),
  addPendingVariable: (sel) => set({ pendingSelection: sel }),
  clearPendingSelection: () => set({ pendingSelection: null }),
  setVariables: (vars) => set({ variables: vars }),
  addVariable: (variable) =>
    set((state) => ({ variables: [...state.variables, variable] })),
  removeVariable: (varKey) =>
    set((state) => ({
      variables: state.variables.filter((v) => v.varKey !== varKey),
    })),
  reorderVariables: (fromIndex, toIndex) =>
    set((state) => {
      const updated = [...state.variables];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return { variables: updated.map((v, i) => ({ ...v, orderIndex: i })) };
    }),
  addDraftField: (field) =>
    set((state) => ({ draftFields: [...state.draftFields, field] })),
  updateDraftField: (field) =>
    set((state) => ({
      draftFields: state.draftFields.map((f) => (f.id === field.id ? field : f)),
    })),
  removeDraftField: (fieldId) =>
    set((state) => ({
      draftFields: state.draftFields.filter((f) => f.id !== fieldId),
    })),
  setDraftFields: (fields) => set({ draftFields: fields }),
  clearDraftFields: () => set({ draftFields: [] }),
  reset: () => set(initialState),
}));

