"use client";

import React, { useCallback, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { UserAssessment } from "@/types/titanium";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import {
  EQUIPMENT_PREFERENCE_OPTIONS,
  JET_LAG_OPTIONS,
  buildUserAssessmentProtocol,
  type EquipmentPreference,
  type JetLagState,
} from "@/features/onboarding/assessmentProtocol";

const SOFT_HAPTIC_MS = 10;
const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function vibrateSoft() {
  if (typeof window === "undefined") return;
  try {
    if ("vibrate" in navigator) navigator.vibrate(SOFT_HAPTIC_MS);
  } catch {
    // ignore
  }
}

function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly { value: T; label: string; hint?: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-[24px] p-1 flex flex-wrap gap-1">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className="flex-1 min-w-[140px] sm:min-w-[180px] rounded-[20px] px-4 py-3 text-left transition-all active:scale-[0.99]"
            style={{
              background: selected ? "linear-gradient(135deg, rgba(0,122,255,0.90) 0%, rgba(0,229,255,0.70) 80%)" : "rgba(255,255,255,0.03)",
              border: selected ? "1px solid rgba(0,229,255,0.35)" : "1px solid rgba(255,255,255,0.08)",
              boxShadow: selected ? "0 0 26px rgba(0,229,255,0.14)" : "none",
              color: selected ? "#000000" : "rgba(255,255,255,0.78)",
              fontWeight: 900,
            }}
          >
            <div className="text-[13px] leading-tight">{opt.label}</div>
            {opt.hint ? (
              <div
                className="mt-1 text-[11px] leading-tight"
                style={{
                  color: selected ? "rgba(0,0,0,0.65)" : "rgba(255,255,255,0.48)",
                }}
              >
                {opt.hint}
              </div>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export default function Assessment({
  onComplete,
}: {
  onComplete: (assessment: UserAssessment) => void;
}) {
  // 4 preguntas: sin repetir frecuencia semanal (ya se pregunta en onboarding).
  const TOTAL_Q = 4;
  const [qIdx, setQIdx] = useState(0);
  const onboardingDays = useOnboardingStore((s) => s.data.days);

  const progressPct = useMemo(() => ((qIdx + 1) / TOTAL_Q) * 100, [qIdx]);
  const progressColor = useMemo(() => {
    // De blanco a cian con el progreso.
    const t = qIdx / (TOTAL_Q - 1);
    const alpha = 0.35 + t * 0.65;
    return `rgba(0,229,255,${alpha.toFixed(2)})`;
  }, [qIdx]);

  const [stayDays, setStayDays] = useState<number>(7);
  const [fatigueState, setFatigueState] = useState<JetLagState>("Energía plena");
  const [equipmentPreference, setEquipmentPreference] = useState<EquipmentPreference>("Peso libre y funcional");
  const [travelLocation, setTravelLocation] = useState<string>("");
  const weeklyFrequency = onboardingDays ?? 3;

  const canContinue = useMemo(() => {
    switch (qIdx) {
      case 0:
        return stayDays >= 1 && stayDays <= 30;
      case 1:
        return fatigueState.length > 0;
      case 2:
        return equipmentPreference.length > 0;
      case 3:
        return travelLocation.trim().length > 1;
      default:
        return true;
    }
  }, [equipmentPreference, fatigueState, qIdx, stayDays, travelLocation]);

  const buildAssessment = useCallback((): UserAssessment => {
    return buildUserAssessmentProtocol({
      stayDays,
      weeklyFrequency,
      fatigueState,
      equipmentPreference,
      travelLocation,
    });
  }, [equipmentPreference, fatigueState, stayDays, travelLocation, weeklyFrequency]);

  const goNext = useCallback(() => {
    if (!canContinue) return;
    vibrateSoft();
    setQIdx((i) => Math.min(TOTAL_Q - 1, i + 1));
  }, [canContinue]);

  const goPrev = useCallback(() => {
    vibrateSoft();
    setQIdx((i) => Math.max(0, i - 1));
  }, []);

  const handleFinish = useCallback(() => {
    const assessment = buildAssessment();
    vibrateSoft();
    onComplete(assessment);
  }, [buildAssessment, onComplete]);

  const header = useMemo(() => {
    const blocks = [
      { k: "GymSuite — BLOQUE I", t: "Lógica de Estancia" },
      { k: "GymSuite — BLOQUE II", t: "Intensidad de Viaje" },
      { k: "GymSuite — BLOQUE II", t: "Preferencia de Equipamiento" },
      { k: "GymSuite — BLOQUE III", t: "Sello de Ubicación" },
    ] as const;
    return blocks[qIdx] ?? blocks[0];
  }, [qIdx]);
  const estimatedSessions = useMemo(() => Math.max(1, Math.round((stayDays / 7) * weeklyFrequency)), [stayDays, weeklyFrequency]);

  return (
    <div
      className="h-full w-full flex flex-col overflow-hidden bg-black pt-[env(safe-area-inset-top,24px)] pb-[env(safe-area-inset-bottom,32px)]"
      style={{ touchAction: "manipulation" }}
    >
      {/* Visual step progress (1px) */}
      <div className="px-5">
        <div className="w-full h-[1px] bg-white/10 overflow-hidden rounded-full">
          <motion.div
            className="h-full rounded-full"
            style={{ background: `linear-gradient(90deg, rgba(255,255,255,0.55) 0%, ${progressColor} 55%, rgba(0,229,255,0.22) 100%)` }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.42, ease: APPLE_EASE }}
          />
        </div>
      </div>

      <div className="px-5 pt-4 flex flex-col flex-1 overflow-hidden">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
              {header.k} · Paso {qIdx + 1}/{TOTAL_Q}
            </div>
            <div className="mt-2 text-[1.7rem] font-black tracking-tight text-white leading-tight">
              {qIdx === 0
                ? "Duración de Estancia"
                : qIdx === 1
                  ? "Estado de Fatiga"
                  : qIdx === 2
                    ? "Preferencia de Equipamiento"
                    : "Ubicación del Hotel"}
            </div>
          </div>
          {qIdx > 0 ? (
            <button
              type="button"
              onClick={goPrev}
              className="w-12 h-12 rounded-full bg-white/5 border border-white/10 text-white/80 flex items-center justify-center"
              style={{ backdropFilter: "blur(20px)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
          ) : (
            <div className="w-12 h-12" />
          )}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={qIdx}
            initial={{ opacity: 0, y: 14, scale: 0.99, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: 0.42, ease: APPLE_EASE }}
            className="flex flex-col flex-1 overflow-hidden"
          >
            {qIdx === 0 && (
              <div className="flex-1 pt-6">
                <div className="text-[14px] text-white/75 leading-relaxed mb-6">
                  ¿Cuántos días dura tu estancia en este hotel?
                </div>
                <div className="rounded-[24px] bg-white/5 border border-white/10 p-4">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-zinc-400">
                    <span>1 día</span>
                    <span className="text-cyan-300 font-black">{stayDays} días</span>
                    <span>30 días</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    step={1}
                    value={stayDays}
                    onChange={(e) => setStayDays(Number(e.target.value))}
                    className="w-full mt-3 accent-cyan-400"
                  />
                </div>
              </div>
            )}

            {qIdx === 1 && (
              <div className="flex-1 pt-6">
                <div className="text-[14px] text-white/75 leading-relaxed mb-6">
                  ¿Cómo te sientes tras el desplazamiento?
                </div>
                <SegmentedControl value={fatigueState} options={JET_LAG_OPTIONS} onChange={setFatigueState} />
              </div>
            )}

            {qIdx === 2 && (
              <div className="flex-1 pt-6">
                <div className="text-[14px] text-white/75 leading-relaxed mb-6">
                  ¿Qué prefieres priorizar en este gimnasio?
                </div>
                <SegmentedControl value={equipmentPreference} options={EQUIPMENT_PREFERENCE_OPTIONS} onChange={setEquipmentPreference} />
              </div>
            )}

            {qIdx === 3 && (
              <div className="flex-1 pt-6">
                <div className="text-[14px] text-white/75 leading-relaxed mb-6">
                  Ubicación de este viaje: escribe ciudad y hotel para registrar tu sello.
                </div>
                <div className="rounded-[24px] bg-white/5 border border-white/10 p-4">
                  <label className="block text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500 mb-2">
                    Ciudad / Hotel
                  </label>
                  <input
                    type="text"
                    value={travelLocation}
                    onChange={(e) => setTravelLocation(e.target.value)}
                    placeholder="Ej: Madrid · Hotel Riu Plaza"
                    className="w-full h-12 rounded-[14px] bg-black/35 border border-white/10 px-4 text-[15px] text-white placeholder:text-zinc-500 outline-none"
                  />
                </div>
                <div className="mt-5 rounded-[24px] bg-white/5 border border-white/10 p-4">
                  <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Preview GymSuite IA</div>
                  <div className="mt-2 text-[14px] text-white/75 leading-relaxed">
                    Perfecto. Vamos a diseñar un bloque de {estimatedSessions} entrenamientos para tu estancia en {travelLocation.trim() || "tu destino"}.
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Bottom action */}
        <div className="pb-0 pt-5">
          {qIdx < TOTAL_Q - 1 ? (
            <motion.button
              key="next"
              type="button"
              onClick={goNext}
              whileTap={{ scale: 0.985 }}
              disabled={!canContinue}
              className="w-full h-14 rounded-[28px] bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-black text-[16px] shadow-[0_20px_40px_rgba(0,229,255,0.12)] transition-all active:opacity-90"
              style={{
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                opacity: canContinue ? 1 : 0.6,
              }}
            >
              Siguiente
            </motion.button>
          ) : (
            <motion.button
              key="finish"
              type="button"
              onClick={handleFinish}
              whileTap={{ scale: 0.985 }}
              className="w-full h-14 rounded-[28px] bg-white text-black font-black text-[16px] shadow-[0_20px_40px_rgba(255,255,255,0.08)] transition-all active:opacity-90"
              style={{
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              Guardar Protocolo
            </motion.button>
          )}
        </div>
      </div>
    </div>
  );
}

