"use client";

import { ChoiceCard } from "@/features/onboarding/ChoiceCard";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import type { GoalOption } from "@/types";

const OPTIONS: { value: GoalOption; label: string; icon: string; subtitle: string }[] = [
  { value: "strength", label: "Ganar fuerza", icon: "💪", subtitle: "Músculos más fuertes y sólidos" },
  { value: "tone", label: "Definir y marcar", icon: "✨", subtitle: "Figura más definida" },
  { value: "maint", label: "Mantenerse activo", icon: "🔄", subtitle: "Conservar tu forma actual" },
];

export function Step4Goal() {
  const { data, setField } = useOnboardingStore();

  return (
    <div className="flex flex-col h-full px-5 pb-6">
      <h2 className="text-[1.75rem] font-bold tracking-tight text-white mb-1">
        ¿Cuál es tu<br />objetivo?
      </h2>
      <p className="text-white/40 text-[14px] mb-8">
        Adaptamos cada ejercicio a tu objetivo.
      </p>

      <div className="flex flex-col gap-3 flex-1">
        {OPTIONS.map((opt) => (
          <ChoiceCard
            key={opt.value}
            selected={data.goal === opt.value}
            onSelect={() => setField("goal", opt.value)}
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
