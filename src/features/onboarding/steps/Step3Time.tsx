"use client";

import { ChoiceCard } from "@/features/onboarding/ChoiceCard";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import type { TimeOption } from "@/types/onboarding";

const OPTIONS: { value: TimeOption; label: string; icon: string; subtitle: string }[] = [
  { value: 30, label: "30 minutos", icon: "⏱️", subtitle: "Rápido y efectivo" },
  { value: 45, label: "45 minutos", icon: "🎯", subtitle: "La sesión estándar" },
  { value: 60, label: "60 minutos", icon: "🏋️", subtitle: "Sesión completa" },
];

export function Step3Time() {
  const { data, setField } = useOnboardingStore();

  return (
    <div className="flex flex-col h-full px-5 pb-6">
      <h2 className="text-[1.75rem] font-bold tracking-tight text-white mb-1">
        ¿Cuánto dura<br />cada sesión?
      </h2>
      <p className="text-white/40 text-[14px] mb-8">
        Construiremos la rutina perfecta para tu tiempo.
      </p>

      <div className="flex flex-col gap-3 flex-1">
        {OPTIONS.map((opt) => (
          <ChoiceCard
            key={opt.value}
            selected={data.time === opt.value}
            onSelect={() => setField("time", opt.value)}
            icon={opt.icon}
            subtitle={opt.subtitle}
          >
            {opt.label}
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}
