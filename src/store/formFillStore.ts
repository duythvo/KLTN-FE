import { create } from "zustand";

// ─── Store ───────────────────────────────────────────────────────────────────

interface FormFillState {
  templateId: string | null;
  instanceId: string | null;
  formValues: Record<string, unknown>;
  savedFormData: Record<string, unknown> | null;
  isEditMode: boolean;

  // Actions
  setTemplateId: (id: string | null) => void;
  setInstanceId: (id: string | null) => void;
  setFormValues: (values: Record<string, unknown>) => void;
  updateFormValue: (key: string, value: unknown) => void;
  loadSavedData: (data: Record<string, unknown>, instanceId: string) => void;
  reset: () => void;
}

const initialState = {
  templateId: null,
  instanceId: null,
  formValues: {},
  savedFormData: null,
  isEditMode: false,
};

export const useFormFillStore = create<FormFillState>((set) => ({
  ...initialState,

  setTemplateId: (id) => set({ templateId: id }),

  setInstanceId: (id) => set({ instanceId: id }),

  setFormValues: (values) => set({ formValues: values }),

  updateFormValue: (key, value) =>
    set((state) => ({
      formValues: { ...state.formValues, [key]: value },
    })),

  loadSavedData: (data, instanceId) =>
    set({
      savedFormData: data,
      formValues: data,
      instanceId,
      isEditMode: true,
    }),

  reset: () => set(initialState),
}));
