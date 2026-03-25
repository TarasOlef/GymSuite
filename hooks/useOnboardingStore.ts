"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OnboardingStep, OnboardingData } from "@/types/onboarding";
import { STEP_REQUIRED_FIELDS } from "@/types/onboarding";

// -------------------------------------------------------
// Store interface
// -------------------------------------------------------

interface OnboardingStore {
  step: OnboardingStep;
  data: OnboardingData;
  direction: 1 | -1; // for animation direction
  // Mutations
  setField: <K extends keyof OnboardingData>(key: K, value: OnboardingData[K]) => void;
  nextStep: () => boolean; // returns false if validation fails
  prevStep: () => void;
  reset: () => void;
}

const INITIAL_DATA: OnboardingData = {};

// -------------------------------------------------------
// Store
// -------------------------------------------------------

export const useOnboardingStore = create<OnboardingStore>()(
  persist(
    (set, get) => ({
      step: 1,
      data: INITIAL_DATA,
      direction: 1,

      setField: (key, value) => {
        set((s) => ({ data: { ...s.data, [key]: value } }));
      },

      nextStep: () => {
        const { step, data } = get();
        // Validate that all required fields for the current step are set
        const required = STEP_REQUIRED_FIELDS[step];
        for (const field of required) {
          if (data[field] === undefined || data[field] === "") return false;
        }
        if (step < 8) {
          set({ step: (step + 1) as OnboardingStep, direction: 1 });
        }
        return true;
      },

      prevStep: () => {
        const { step } = get();
        if (step > 1) {
          set({ step: (step - 1) as OnboardingStep, direction: -1 });
        }
      },

      reset: () => set({ step: 1, data: INITIAL_DATA, direction: 1 }),
    }),
    {
      name: "hotelhack-onboarding", // localStorage key
      partialize: (state) => ({ step: state.step, data: state.data }),
    }
  )
);
