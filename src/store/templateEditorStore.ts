import { create } from "zustand";

// ─── Types ───────────────────────────────────────────────────────────────────

export type VarType = "TEXT" | "NUMBER" | "DATE" | "IMAGE" | "TABLE";

export interface PendingSelection {
  selectedText: string;
  paragraphContextBefore: string;
  paragraphContextAfter: string;
  occurrenceIndex: number;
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

// ─── Store ───────────────────────────────────────────────────────────────────

interface TemplateEditorState {
  templateId: string | null;
  variables: TemplateVariable[];
  pendingSelection: PendingSelection | null;

  // Actions
  setTemplateId: (id: string | null) => void;
  addPendingVariable: (sel: PendingSelection) => void;
  clearPendingSelection: () => void;
  setVariables: (vars: TemplateVariable[]) => void;
  addVariable: (variable: TemplateVariable) => void;
  removeVariable: (varKey: string) => void;
  reorderVariables: (fromIndex: number, toIndex: number) => void;
  reset: () => void;
}

const initialState = {
  templateId: null,
  variables: [],
  pendingSelection: null,
};

export const useTemplateEditorStore = create<TemplateEditorState>((set) => ({
  ...initialState,

  setTemplateId: (id) => set({ templateId: id }),

  addPendingVariable: (sel) => set({ pendingSelection: sel }),

  clearPendingSelection: () => set({ pendingSelection: null }),

  setVariables: (vars) => set({ variables: vars }),

  addVariable: (variable) =>
    set((state) => ({
      variables: [...state.variables, variable],
    })),

  removeVariable: (varKey) =>
    set((state) => ({
      variables: state.variables.filter((v) => v.varKey !== varKey),
    })),

  reorderVariables: (fromIndex, toIndex) =>
    set((state) => {
      const updated = [...state.variables];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return {
        variables: updated.map((v, i) => ({ ...v, orderIndex: i })),
      };
    }),

  reset: () => set(initialState),
}));
