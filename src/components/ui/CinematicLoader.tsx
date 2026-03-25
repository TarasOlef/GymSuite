"use client";

import { AnimatePresence, motion } from "framer-motion";
import React, { useEffect, useMemo, useState } from "react";

const A11Y_LABEL = "Cargando...";

type CinematicLoaderProps = {
  city?: string;
  overlay?: boolean;
};

function extractCity(cityOrPlace: string | undefined): string {
  const raw = (cityOrPlace ?? "").trim();
  if (!raw) return "tu ciudad";
  // Formato esperado: "Ciudad · Hotel ..." (solo mostramos Ciudad)
  const parts = raw.split("·").map((p) => p.trim()).filter(Boolean);
  return parts[0] || raw;
}

export default function CinematicLoader({ city, overlay = false }: CinematicLoaderProps) {
  const safeCity = useMemo(() => extractCity(city), [city]);
  const [phraseIndex, setPhraseIndex] = useState(0);

  const messages = useMemo(() => {
    return [
      "Sincronizando datos con tu Suite de Entrenamiento...",
      "IA analizando biomecánica y vectores de fuerza...",
      `Personalizando plan para tu estancia en ${safeCity}...`,
      "Verificando sellos de hotel y logros...",
      "Finalizando tu Pasaporte de Fitness...",
    ];
  }, [safeCity]);

  const pulseMs = 1400;

  // Haptics synced with strongest pulse.
  useEffect(() => {
    let cancelled = false;
    const id = window.setInterval(() => {
      if (cancelled) return;
      try {
        if ("vibrate" in navigator) navigator.vibrate(10);
      } catch {
        // ignore
      }
    }, pulseMs);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhraseIndex((p) => (p + 1) % messages.length);
    }, 2000);
    return () => window.clearInterval(id);
  }, [messages.length]);

  const containerStyle: React.CSSProperties = {
    paddingTop: "env(safe-area-inset-top, 24px)",
    paddingBottom: "env(safe-area-inset-bottom, 32px)",
  };

  return (
    <div
      role="status"
      aria-label={A11Y_LABEL}
      className={
        overlay
          ? "fixed inset-0 z-[999] bg-black flex items-center justify-center"
          : "h-full w-full min-h-[100dvh] bg-black flex items-center justify-center"
      }
      style={containerStyle}
    >
      <div className="w-full flex flex-col items-center justify-center px-6 text-center select-none">
        {/* Neural Pulse */}
        <div className="relative w-28 h-28 flex items-center justify-center">
          {/* Concentric waves */}
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="absolute inset-0 rounded-full"
              style={{ border: "1px solid rgba(0,229,255,0.55)" }}
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: [0, 0.75, 0], scale: [0.72, 1.05, 1.2] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: [0.4, 0, 0.2, 1],
                delay: i * 0.18,
              }}
            />
          ))}

          {/* Dumbbell icon */}
          <motion.div
            className="relative z-10"
            style={{ filter: "drop-shadow(0 0 22px rgba(0,229,255,0.25))" }}
            animate={{
              rotate: [0, 360],
            }}
            transition={{
              duration: 16,
              repeat: Infinity,
              ease: "linear",
            }}
          >
            <motion.svg
              width="72"
              height="72"
              viewBox="0 0 72 72"
              fill="none"
              initial={{ opacity: 0.9 }}
              animate={{ opacity: [0.85, 1, 0.85] }}
              transition={{ duration: 1.35, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
            >
              {/* bar */}
              <motion.line
                x1="12"
                y1="36"
                x2="60"
                y2="36"
                stroke="#00E5FF"
                strokeWidth="3"
                strokeLinecap="round"
                initial={{ pathLength: 1 }}
              />
              {/* left weight */}
              <motion.circle
                cx="18"
                cy="36"
                r="7"
                stroke="#00E5FF"
                strokeWidth="2.5"
              />
              {/* right weight */}
              <motion.circle
                cx="54"
                cy="36"
                r="7"
                stroke="#00E5FF"
                strokeWidth="2.5"
              />

              {/* tiny inner highlight */}
              <motion.circle
                cx="18"
                cy="36"
                r="3.2"
                stroke="rgba(255,255,255,0.85)"
                strokeWidth="1.5"
                opacity={0.65}
                animate={{ opacity: [0.3, 0.85, 0.3] }}
                transition={{ duration: 1.35, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
              />
              <motion.circle
                cx="54"
                cy="36"
                r="3.2"
                stroke="rgba(255,255,255,0.85)"
                strokeWidth="1.5"
                opacity={0.65}
                animate={{ opacity: [0.3, 0.85, 0.3] }}
                transition={{ duration: 1.35, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
              />
            </motion.svg>
          </motion.div>
        </div>

        {/* Text loop */}
        <div className="mt-6 w-full max-w-[320px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={phraseIndex}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
              className="text-white/75 text-[15px] leading-relaxed font-medium"
            >
              {messages[phraseIndex]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

