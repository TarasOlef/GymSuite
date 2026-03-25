"use client";

import { useOnboardingStore } from "@/store/useOnboardingStore";
import Assessment from "@/features/onboarding/Assessment";

export function Step6Assessment() {
  const { nextStep, setField } = useOnboardingStore();

  return (
    <Assessment
      onComplete={(assessment) => {
        setField("assessment", assessment);
        nextStep();
      }}
    />
  );
}

