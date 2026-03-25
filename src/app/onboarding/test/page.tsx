"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

// ----------------------------------------------------------------------------
// Types & Defaults
// ----------------------------------------------------------------------------

type Gender = "Hombre" | "Mujer" | "Otro";
type Goal = "muscle" | "fat-loss" | "maintenance";
type Level = "beginner" | "intermediate" | "advanced";
type UnitSystem = "metric" | "imperial";

interface AssessmentData {
  gender: Gender;
  age: string;
  weight: string;
  height: string;
  unitSystem: UnitSystem;
  goal: Goal;
  level: Level;
  stayDuration: number;
}

const INITIAL_DATA: AssessmentData = {
  gender: "Hombre",
  age: "",
  weight: "",
  height: "",
  unitSystem: "metric",
  goal: "muscle",
  level: "beginner",
  stayDuration: 7,
};

// ----------------------------------------------------------------------------
// Components: UI Sub-elements
// ----------------------------------------------------------------------------

const StepIndicator = ({ current, total }: { current: number; total: number }) => (
  <div className="fixed top-0 left-0 w-full h-[2px] bg-white/10 z-50">
    <motion.div
      className="h-full bg-apple-blue shadow-[0_0_8px_rgba(0,122,255,0.8)]"
      initial={{ width: 0 }}
      animate={{ width: `${(current / total) * 100}%` }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    />
  </div>
);

const PillSelector = ({
  options,
  active,
  onChange,
}: {
  options: string[];
  active: string;
  onChange: (val: any) => void;
}) => (
  <div className="flex bg-white/5 p-1 rounded-full mb-8 self-center">
    {options.map((opt) => (
      <button
        key={opt}
        onClick={() => onChange(opt)}
        className={cn(
          "px-6 py-2 rounded-full text-sm font-medium transition-all duration-300",
          active === opt ? "bg-white text-black shadow-lg" : "text-zinc-500"
        )}
      >
        {opt.toUpperCase()}
      </button>
    ))}
  </div>
);

// ----------------------------------------------------------------------------
// Main Page Component
// ----------------------------------------------------------------------------

export default function AssessmentOnboarding() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [data, setData] = useState<AssessmentData>(INITIAL_DATA);
  const totalSteps = 3;

  const updateData = (updates: Partial<AssessmentData>) => {
    setData((prev) => ({ ...prev, ...updates }));
  };

  const handleNext = () => {
    if (step < totalSteps) {
      setStep(step + 1);
    } else {
      // Finalize: Save to localStorage & redirect
      localStorage.setItem("user_assessment", JSON.stringify(data));
      router.push("/onboarding/save-progress");
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  // --------------------------------------------------------------------------
  // Step Renderers
  // --------------------------------------------------------------------------

  const renderStep1 = () => (
    <motion.div
      key="step1"
      initial={{ x: 50, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -50, opacity: 0 }}
      className="flex flex-col flex-1"
    >
      <h2 className="text-3xl font-bold mb-2">Biometría</h2>
      <p className="text-zinc-500 mb-8">Danos los detalles para personalizar tu plan.</p>

      <PillSelector
        options={["metric", "imperial"]}
        active={data.unitSystem}
        onChange={(val) => updateData({ unitSystem: val })}
      />

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="flex flex-col">
          <label className="caption text-zinc-500 mb-2">Género</label>
          <select
            value={data.gender}
            onChange={(e) => updateData({ gender: e.target.value as Gender })}
            className="h-14 bg-white/5 rounded-2xl px-4 outline-none border border-white/5 focus:border-apple-blue/50 transition-colors"
          >
            <option value="Hombre">Hombre</option>
            <option value="Mujer">Mujer</option>
            <option value="Otro">Otro</option>
          </select>
        </div>
        <div className="flex flex-col">
          <label className="caption text-zinc-500 mb-2">Edad</label>
          <input
            type="text"
            inputMode="numeric"
            placeholder="25"
            value={data.age}
            onChange={(e) => updateData({ age: e.target.value })}
            className="h-14 bg-white/5 rounded-2xl px-4 outline-none border border-white/5 focus:border-apple-blue/50 transition-colors"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col">
          <label className="caption text-zinc-500 mb-2">
            Peso ({data.unitSystem === "metric" ? "kg" : "lbs"})
          </label>
          <input
            type="text"
            inputMode="numeric"
            placeholder={data.unitSystem === "metric" ? "75" : "165"}
            value={data.weight}
            onChange={(e) => updateData({ weight: e.target.value })}
            className="h-14 bg-white/5 rounded-2xl px-4 outline-none border border-white/5 focus:border-apple-blue/50 transition-colors"
          />
        </div>
        <div className="flex flex-col">
          <label className="caption text-zinc-500 mb-2">
            Altura ({data.unitSystem === "metric" ? "cm" : "ft"})
          </label>
          <input
            type="text"
            inputMode="numeric"
            placeholder={data.unitSystem === "metric" ? "180" : "5.11"}
            value={data.height}
            onChange={(e) => updateData({ height: e.target.value })}
            className="h-14 bg-white/5 rounded-2xl px-4 outline-none border border-white/5 focus:border-apple-blue/50 transition-colors"
          />
        </div>
      </div>
    </motion.div>
  );

  const renderStep2 = () => (
    <motion.div
      key="step2"
      initial={{ x: 50, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -50, opacity: 0 }}
      className="flex flex-col flex-1"
    >
      <h2 className="text-3xl font-bold mb-2">Tu Objetivo</h2>
      <p className="text-zinc-500 mb-8">¿Qué quieres lograr en este viaje?</p>

      <div className="space-y-4">
        {[
          { id: "muscle", label: "Ganar Músculo", desc: "Enfoque en fuerza e hipertrofia" },
          { id: "fat-loss", label: "Perder Grasa", desc: "Definición y déficit calórico" },
          { id: "maintenance", label: "Mantenimiento", desc: "Salud general y energía" },
        ].map((g) => (
          <button
            key={g.id}
            onClick={() => updateData({ goal: g.id as Goal })}
            className={cn(
              "w-full p-6 rounded-[24px] text-left transition-all duration-300 border",
              data.goal === g.id
                ? "bg-white/10 border-apple-blue/50 shadow-[0_0_20px_rgba(0,122,255,0.15)]"
                : "bg-white/5 border-transparent opacity-60"
            )}
          >
            <h3 className="text-lg font-bold mb-1">{g.label}</h3>
            <p className="text-sm text-zinc-400">{g.desc}</p>
          </button>
        ))}
      </div>
    </motion.div>
  );

  const renderStep3 = () => (
    <motion.div
      key="step3"
      initial={{ x: 50, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -50, opacity: 0 }}
      className="flex flex-col flex-1"
    >
      <h2 className="text-3xl font-bold mb-2">Experiencia</h2>
      <p className="text-zinc-500 mb-8">Nivel y duración de tu estancia.</p>

      <label className="caption text-zinc-500 mb-4">Nivel Actual</label>
      <div className="grid grid-cols-3 gap-3 mb-12">
        {["beginner", "intermediate", "advanced"].map((lvl) => (
          <button
            key={lvl}
            onClick={() => updateData({ level: lvl as Level })}
            className={cn(
              "aspect-square rounded-full flex items-center justify-center text-xs font-bold transition-all border",
              data.level === lvl
                ? "bg-apple-blue border-apple-blue text-white scale-110 shadow-lg"
                : "bg-white/5 border-transparent text-zinc-500"
            )}
          >
            {lvl.toUpperCase().slice(0, 3)}
          </button>
        ))}
      </div>

      <label className="caption text-zinc-500 mb-4">Días de Estancia: {data.stayDuration}</label>
      <div className="px-2 mb-12">
        <input
          type="range"
          min="1"
          max="14"
          value={data.stayDuration}
          onChange={(e) => updateData({ stayDuration: parseInt(e.target.value) })}
          className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-apple-blue"
        />
        <div className="flex justify-between mt-2 text-[10px] text-zinc-600 font-bold uppercase tracking-widest">
          <span>1 Día</span>
          <span>14 Días</span>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="h-[100dvh] w-full bg-black text-white flex flex-col overflow-hidden relative select-none touch-none pt-[env(safe-area-inset-top,20px)] pb-[env(safe-area-inset-bottom,20px)]">
      <StepIndicator current={step} total={totalSteps} />

      <div className="flex-1 px-8 pt-12 flex flex-col">
        <AnimatePresence mode="wait">
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
        </AnimatePresence>
      </div>

      <footer className="px-8 flex flex-col gap-4">
        <motion.div whileTap={{ scale: 0.98 }}>
          <Button
            onClick={handleNext}
            className="w-full h-16 rounded-[20px] bg-white text-black font-bold text-lg"
          >
            {step === totalSteps ? "Finalizar" : "Siguiente"}
          </Button>
        </motion.div>

        {step > 1 && (
          <button
            onClick={handleBack}
            className="py-2 text-zinc-500 font-medium text-sm"
          >
            Atrás
          </button>
        )}
      </footer>
    </div>
  );
}
