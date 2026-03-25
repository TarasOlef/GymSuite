"use client";

import { ChoiceCard } from "@/features/onboarding/ChoiceCard";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import type { LevelOption } from "@/types/onboarding";

const OPTIONS: { value: LevelOption; label: string; icon: string; subtitle: string }[] = [
  {
    value: "beg",
    label: "Principiante",
    icon: "🌿",
    subtitle: "Menos de 1 año entrenando con regularidad",
  },
  {
    value: "pro",
    label: "Experimentado",
    icon: "🎖️",
    subtitle: "1+ años de entrenamiento constante",
  },
];

export function Step5Level() {
  const { data, setField } = useOnboardingStore();

  return (
    <div className="flex flex-col h-full px-5 pb-6">
      <h2 className="text-[1.75rem] font-bold tracking-tight text-white mb-1">
        Tu nivel de experiencia<br />?
      </h2>
      <p className="text-white/40 text-[14px] mb-8">
        Ajustamos intensidad, series y descansos para tu perfil.
      </p>

      <div className="flex flex-col gap-3 flex-1">
        {OPTIONS.map((opt) => (
          <ChoiceCard
            key={opt.value}
            selected={data.level === opt.value}
            onSelect={() => setField("level", opt.value)}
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
