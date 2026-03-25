"use client";

import { useEffect, useMemo, useState } from "react";
import CinematicLoader from "@/components/ui/CinematicLoader";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import type { UserAssessment } from "@/types/titanium";

function extractCity(travelLocation: string): string {
  const raw = travelLocation.trim();
  if (!raw) return "tu ciudad";
  // Formato esperado: "Ciudad · Hotel ..."
  const parts = raw.split("·").map((p) => p.trim()).filter(Boolean);
  return parts[0] || raw;
}

export function Step7Loading() {
  const { data } = useOnboardingStore();
  const assessment = data.assessment as UserAssessment | undefined;

  const city = useMemo(() => {
    const raw = typeof assessment?.travelLocation === "string" ? assessment.travelLocation : "";
    return extractCity(raw);
  }, [assessment?.travelLocation]);

  const estimatedSessions = useMemo(() => {
    const stay = typeof assessment?.stayDuration === "number" ? assessment.stayDuration : 7;
    const perWeek =
      typeof assessment?.daysPerWeek === "number"
        ? assessment.daysPerWeek
        : typeof data.days === "number"
          ? data.days
          : 3;
    return Math.max(1, Math.round((stay / 7) * perWeek));
  }, [assessment?.daysPerWeek, assessment?.stayDuration, data.days]);

  const phrase = `Analizando... Preparando tu Suite de Entrenamiento de ${estimatedSessions} sesiones para tu estancia en ${city}`;
  return <CinematicLoader city={city} overlay={false} />;
}
