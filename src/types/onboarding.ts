import { z } from "zod";
import type { UserAssessment } from "./titanium";

// -------------------------------------------------------
// Step-specific data schemas
// -------------------------------------------------------

export const OnboardingDataSchema = z.object({
  days: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
  time: z.union([z.literal(30), z.literal(45), z.literal(60)]).optional(),
  goal: z.enum(["strength", "tone", "maint"]).optional(),
  level: z.enum(["beg", "pro"]).optional(),
  name: z.string().min(1).max(40).optional(),
  image_url: z.string().url().optional(),
  assessment: z
    .object({
      biomechanicalLimits: z.array(z.string()).optional(),
      gymArchetype: z.string().optional(),
      nutritionChallenge: z.string().optional(),
      technicalLevel: z.string().optional(),
      travelTimeWindow: z.enum(["Express", "Estándar", "Performance"]).optional(),
      travelStressSensitivity: z.enum(["Me agota", "Soy resiliente", "Variable"]).optional(),
      travelLocation: z.string().optional(),
    })
    .partial()
    .optional(),
});

export const OnboardingStepSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
  z.literal(8),
  z.literal(9),
]);

export const OnboardingStateSchema = z.object({
  step: OnboardingStepSchema,
  data: OnboardingDataSchema,
});

// -------------------------------------------------------
// Derived TypeScript types
// -------------------------------------------------------

export type OnboardingStep = z.infer<typeof OnboardingStepSchema>;
export type OnboardingData = z.infer<typeof OnboardingDataSchema>;
export type OnboardingState = z.infer<typeof OnboardingStateSchema>;

export type DaysOption = 2 | 3 | 4 | 5;
export type TimeOption = 30 | 45 | 60;
export type GoalOption = "strength" | "tone" | "maint";
export type LevelOption = "beg" | "pro";

// Step-level validation: which fields are required to advance from each step
export const STEP_REQUIRED_FIELDS: Record<OnboardingStep, (keyof OnboardingData)[]> = {
  1: [],
  2: ["days"],
  3: ["time"],
  4: ["goal"],
  5: ["level"],
  6: ["assessment"],
  7: ["name"],
  8: [],
  9: [],
};
