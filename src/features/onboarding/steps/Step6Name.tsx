"use client";

import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useOnboardingStore } from "@/store/useOnboardingStore";

interface StepProps {
  onNext: () => void;
}

export function Step6Name({ onNext }: StepProps) {
  const { data, setField } = useOnboardingStore();
  const [viewportHeight, setViewportHeight] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Track visual viewport to keep CTA above the software keyboard
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const syncViewport = () => setViewportHeight(vv.height);
    syncViewport();
    vv.addEventListener("resize", syncViewport);
    return () => vv.removeEventListener("resize", syncViewport);
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const canContinue = (data.name?.trim().length ?? 0) > 0;

  const handleContinue = () => {
    if (canContinue) onNext();
  };

  // Bottom of CTA sticks just above the keyboard
  const bottomOffset =
    viewportHeight > 0
      ? window.innerHeight - viewportHeight + 24
      : 32; // safe-area fallback

  return (
    <div className="flex flex-col h-full px-5">
      <h2 className="text-[1.75rem] font-bold tracking-tight text-white mb-1">
        ¿Cómo te llamas?
      </h2>
      <p className="text-white/40 text-[14px] mb-10">
        Con tu nombre basta.
      </p>

      {/* Minimalist input */}
      <input
        ref={inputRef}
        type="text"
        value={data.name ?? ""}
        onChange={(e) => setField("name", e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleContinue()}
        placeholder="Tu nombre"
        maxLength={40}
        autoComplete="given-name"
        style={{ backgroundColor: "rgba(0,0,0,0)" }}
        className="w-full border-b-2 border-white/20 focus:border-blue-500 text-white text-[1.4rem] font-semibold py-3 outline-none placeholder:text-white/20 transition-colors duration-300 caret-blue-400"
      />

      {/* Floating Continue button that rises above keyboard */}
      <motion.button
        type="button"
        onClick={handleContinue}
        animate={{ opacity: canContinue ? 1 : 0.35 }}
        whileTap={{ scale: 0.96 }}
        style={{ bottom: bottomOffset }}
        className="fixed left-5 right-5 py-4 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-semibold text-[17px] shadow-lg shadow-blue-500/40 transition-all duration-300"
      >
        Continuar ✦
      </motion.button>
    </div>
  );
}
