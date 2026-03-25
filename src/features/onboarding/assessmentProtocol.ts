import type { UserAssessment } from "@/types/titanium";

export type JetLagState = "Energía plena" | "Fatiga de viaje" | "Recuperación activa";
export type EquipmentPreference = "Peso libre y funcional" | "Máquinas y poleas" | "Solo peso corporal";

export type OptionWithHint<T extends string> = {
  value: T;
  label: string;
  hint?: string;
};

export const JET_LAG_OPTIONS: OptionWithHint<JetLagState>[] = [
  { value: "Energía plena", label: "Energía plena", hint: "Puedo entrenar con intensidad normal" },
  { value: "Fatiga de viaje", label: "Fatiga de viaje (Jet Lag)", hint: "Necesito menor carga inicial" },
  { value: "Recuperación activa", label: "Recuperación activa", hint: "Prefiero volumen moderado y movilidad" },
];

export const EQUIPMENT_PREFERENCE_OPTIONS: OptionWithHint<EquipmentPreference>[] = [
  { value: "Peso libre y funcional", label: "Peso libre y funcional" },
  { value: "Máquinas y poleas", label: "Máquinas y poleas" },
  { value: "Solo peso corporal", label: "Solo peso corporal" },
];

export function buildUserAssessmentProtocol(params: {
  stayDays: number;
  weeklyFrequency: number;
  fatigueState: JetLagState;
  equipmentPreference: EquipmentPreference;
  travelLocation: string;
}): UserAssessment {
  const location = params.travelLocation.trim();

  const weekly = Math.max(1, Math.min(7, Math.round(params.weeklyFrequency)));
  const stay = Math.max(1, Math.min(30, Math.round(params.stayDays)));
  const totalSessions = Math.max(1, Math.round((stay / 7) * weekly));

  const mappedStress =
    params.fatigueState === "Energía plena"
      ? "Soy resiliente"
      : params.fatigueState === "Fatiga de viaje"
        ? "Me agota"
        : "Variable";

  const mappedGym =
    params.equipmentPreference === "Peso libre y funcional"
      ? "Hotel Estándar"
      : params.equipmentPreference === "Máquinas y poleas"
        ? "Business Pro"
        : "Minimalista";

  const mappedTimeWindow = totalSessions <= 2 ? "Express" : totalSessions <= 4 ? "Estándar" : "Performance";

  return {
    biomechanicalLimits: [],
    gymArchetype: mappedGym,
    technicalLevel: "Competente",
    travelTimeWindow: mappedTimeWindow,
    travelLocation: location.length > 0 ? location : "Por definir",
    daysPerWeek: weekly,
    stayDuration: stay,
    // Compatibilidad con el motor de IA actual.
    nutritionChallenge: "Falta de Proteína de calidad",
    travelStressSensitivity: mappedStress,
  };
}

