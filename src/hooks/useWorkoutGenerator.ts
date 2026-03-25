"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AIRoutineDay,
  GenerateRoutineErrorResponse,
  GenerateRoutineRequest,
  GenerateRoutineResponse,
} from "@/types/ai";

export type WorkoutGeneratorStatus = "idle" | "running" | "success" | "error";

export interface WorkoutGeneratorState {
  status: WorkoutGeneratorStatus;
  progress: number; // UI-only progress; backend no reporta % real
  errorMessage: string | null;
  lastResponse: GenerateRoutineResponse | null;
}

export interface UseWorkoutGeneratorOptions {
  timeoutMs?: number;
  endpoint?: string;
  onHaptic?: (kind: "start" | "tick" | "success" | "error") => void;
}

const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

const isAIRoutineDayArray = (v: unknown): v is AIRoutineDay[] => {
  if (!Array.isArray(v)) return false;
  return v.every((day) => {
    if (typeof day !== "object" || day === null) return false;
    const d = day as Record<string, unknown>;
    if (typeof d.day_number !== "number") return false;
    if (typeof d.focus !== "string") return false;
    if (!Array.isArray(d.exercises)) return false;
    // Validación mínima: evitamos “any” y comprobamos campos esenciales
    return d.exercises.every((ex) => {
      if (typeof ex !== "object" || ex === null) return false;
      const e = ex as Record<string, unknown>;
        const maybeWeight = e.weight_kg;
        const weightOk = typeof maybeWeight === "undefined" || typeof maybeWeight === "number";
        return (
          typeof e.name === "string" &&
          typeof e.sets === "number" &&
          typeof e.reps === "string" &&
          typeof e.rest === "string" &&
          typeof e.technique_tip === "string" &&
          weightOk
        );
    });
  });
};

const isGenerateRoutineResponse = (v: unknown): v is GenerateRoutineResponse => {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    isStringArray(r.equipment_detected) &&
    isAIRoutineDayArray(r.routine) &&
    typeof r.credits_remaining === "number"
  );
};

const isGenerateRoutineErrorResponse = (v: unknown): v is GenerateRoutineErrorResponse => {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.message !== "string") return false;
  if (typeof r.error !== "string") return false;
  return true;
};

export function useWorkoutGenerator(options: UseWorkoutGeneratorOptions = {}) {
  const {
    timeoutMs = 90_000,
    endpoint = "/api/generate-routine",
    onHaptic,
  } = options;

  const [state, setState] = useState<WorkoutGeneratorState>({
    status: "idle",
    progress: 0,
    errorMessage: null,
    lastResponse: null,
  });

  const controllerRef = useRef<AbortController | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const inFlightRunIdRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, []);

  const start = useCallback(
    async (request: GenerateRoutineRequest) => {
      if (state.status === "running") return;

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      const runId = inFlightRunIdRef.current + 1;
      inFlightRunIdRef.current = runId;
      startedAtRef.current = Date.now();

      onHaptic?.("start");
      setState({
        status: "running",
        progress: 0,
        errorMessage: null,
        lastResponse: null,
      });

      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      progressTimerRef.current = setInterval(() => {
        setState((prev) => {
          if (prev.status !== "running") return prev;
          const elapsed = startedAtRef.current ? Date.now() - startedAtRef.current : 0;
          // UI progress: sube rápido al inicio y se frena cerca del “90%”
          const target = Math.min(90, (elapsed / timeoutMs) * 90);
          return { ...prev, progress: target };
        });
      }, 180);

      const timeoutId = setTimeout(() => {
        controller.abort();
      }, timeoutMs);

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });

        const json: unknown = await res.json().catch(() => null);

        if (!res.ok) {
          if (isGenerateRoutineErrorResponse(json)) {
            throw new Error(json.message);
          }
          throw new Error("No pudimos generar tu rutina. Inténtalo de nuevo.");
        }

        if (!isGenerateRoutineResponse(json)) {
          throw new Error("Respuesta inválida del motor de rutina.");
        }

        // Asegurar progress full en UI
        if (runId === inFlightRunIdRef.current) {
          setState((prev) => ({ ...prev, status: "success", progress: 100, lastResponse: json }));
        }
        onHaptic?.("success");
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.name === "AbortError"
              ? "Tiempo de espera agotado. Reintenta el escaneo."
              : err.message
            : "Error inesperado durante la generación.";

        if (runId === inFlightRunIdRef.current) {
          setState((prev) => ({ ...prev, status: "error", errorMessage: msg, progress: prev.progress }));
        }
        onHaptic?.("error");
      } finally {
        clearTimeout(timeoutId);
        if (progressTimerRef.current) clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
    },
    [endpoint, onHaptic, state.status, timeoutMs]
  );

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    controllerRef.current = null;
    progressTimerRef.current = null;
    inFlightRunIdRef.current += 1;
    setState({ status: "idle", progress: 0, errorMessage: null, lastResponse: null });
  }, []);

  return { state, start, reset };
}

