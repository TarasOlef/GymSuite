"use client";

import { motion } from "framer-motion";
import type { OnboardingStep } from "@/types/onboarding";

const TOTAL_STEPS = 9;

interface ProgressBarProps {
  currentStep: OnboardingStep;
}

/**
 * ProgressBar: Cupertino Single-Bar Edition
 * A minimalist, continuous progress bar that fills up as the user completes steps.
 */
export function ProgressBar({ currentStep }: ProgressBarProps) {
  // Calculate percentage: we map 1 -> 12.5%, 8 -> 100%
  const percentage = (currentStep / TOTAL_STEPS) * 100;

  return (
    <div className="w-full h-1 bg-white/10 overflow-hidden relative">
      <motion.div
        className="absolute top-0 left-0 h-full bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.6)]"
        initial={{ width: "0%" }}
        animate={{ width: `${percentage}%` }}
        transition={{
          duration: 0.8,
          ease: [0.32, 0.72, 0, 1], // iOS fluid curve
        }}
      />
    </div>
  );
}
