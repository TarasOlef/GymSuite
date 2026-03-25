/**
 * titanium-types.ts
 * Core interfaces for the HotelGym "Titanium" Architecture.
*/

import type { AIRoutineDay } from "./ai";

export interface UserAssessment {
  gender?: "male" | "female" | "other";
  age?: number;
  weight?: number;
  height?: number;
  unitSystem?: "metric" | "imperial";
  goal?: "muscle" | "fat-loss" | "maintenance" | "strength";
  level?: "beginner" | "intermediate" | "advanced";
  stayDuration?: number;
  daysPerWeek?: number;

  // ============================================================
  // GymSuite Apex — Biomechanical onboarding protocol
  // ============================================================
  /**
   * Restricciones y/o molestias activas reportadas por el usuario.
   * Se usa para filtrar ejercicios potencialmente riesgosos.
   */
  biomechanicalLimits?: string[];

  /**
   * Arquetipo de gimnasio de destino (optimiza selección de patrones).
   */
  gymArchetype?: string;

  /**
   * Desafío nutricional dominante en contexto de viaje.
   * Se usa para inicializar tarjetas de “Estrategias de Nutrición”.
   */
  nutritionChallenge?: string;

  /**
   * Nivel técnico real del usuario para patrones complejos.
   * Se usa para ajustar complejidad, progreso y foco en técnica.
   */
  technicalLevel?: string;

  // Campos adicionales del protocolo (opcionales pero útiles)
  travelTimeWindow?: "Express" | "Estándar" | "Performance";
  travelStressSensitivity?: "Me agota" | "Soy resiliente" | "Variable";
  travelLocation?: string;
}

export interface Exercise {
  exercise_name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  instructions: string;
  video_url?: string;
  muscles_targeted?: string[];
}

export interface WorkoutSection {
  section_name: string;
  exercises: Exercise[];
}

export interface WorkoutPlan {
  id: string;
  routine_name: string;
  sections: WorkoutSection[];
  routine?: AIRoutineDay[];
  equipment_detected?: string[];
  created_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
  isPro: boolean;
  freeScansLeft: number;
  onboardingCompleted: boolean;
}
