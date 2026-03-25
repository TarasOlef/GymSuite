"use client";

import { ChoiceCard } from "@/features/onboarding/ChoiceCard";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import type { DaysOption } from "@/types";

const OPTIONS: { value: DaysOption; label: string; icon: string; subtitle: string }[] = [
  { value: 2, label: "2 días/semana", icon: "🌱", subtitle: "Compromiso ligero" },
  { value: 3, label: "3 días/semana", icon: "⚡", subtitle: "El punto ideal" },
  { value: 4, label: "4 días/semana", icon: "🔥", subtitle: "Progreso sólido" },
  { value: 5, label: "5 días/semana", icon: "💎", subtitle: "Modo élite" },
];

export function Step2Days() {
  const { data, setField } = useOnboardingStore();

  return (
    <div className="flex flex-col h-full px-5 pb-6">
      <h2 className="text-[1.75rem] font-bold tracking-tight text-white mb-1">
        ¿Cuántos días<br />puedes entrenar?
      </h2>
      <p className="text-white/40 text-[14px] mb-8">
        Sé honesto: la constancia supera la intensidad.
      </p>

      <div className="flex flex-col gap-3 flex-1">
        {OPTIONS.map((opt) => (
          <ChoiceCard
            key={opt.value}
            selected={data.days === opt.value}
            onSelect={() => setField("days", opt.value)}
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
