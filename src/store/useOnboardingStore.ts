import { create } from "zustand";
import type { OnboardingData, OnboardingStep } from "@/types";

interface OnboardingStore {
  step: OnboardingStep;
  direction: number;
  data: OnboardingData;
  setField: <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => void;
  nextStep: () => void;
  prevStep: () => void;
  reset: () => void;
}

const defaultData: OnboardingData = {
  days: 3,
  time: 45,
  goal: "tone",
  level: "beg",
  name: "",
  image_url: "",
};

export const useOnboardingStore = create<OnboardingStore>((set) => ({
  step: 1,
  direction: 1,
  data: defaultData,
  setField: (field, value) => 
    set((state) => ({ data: { ...state.data, [field]: value } })),
  nextStep: () => set((state) => {
    if (state.step >= 9) return state;
    return { step: (state.step + 1) as OnboardingStep, direction: 1 };
  }),
  prevStep: () => set((state) => {
    if (state.step <= 1) return state;
    return { step: (state.step - 1) as OnboardingStep, direction: -1 };
  }),
  reset: () => set({ step: 1, direction: 1, data: defaultData }),
}));
