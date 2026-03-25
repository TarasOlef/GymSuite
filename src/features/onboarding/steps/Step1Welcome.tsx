"use client";

import { motion } from "framer-motion";

interface StepProps {
  onNext: () => void;
}

export function Step1Welcome({ onNext }: StepProps) {
  return (
    <div className="flex flex-col h-full items-center justify-center px-8 text-center">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 22, delay: 0.1 }}
        className="w-28 h-28 rounded-[2.5rem] overflow-hidden border border-white/10 shadow-2xl shadow-blue-500/25 mb-8"
      >
        <img
          src="/gymsuite-logo.png"
          alt="GymSuite Logo"
          className="w-full h-full object-cover"
          draggable={false}
        />
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, ease: [0.32, 0.72, 0, 1] }}
        className="text-[2rem] font-bold tracking-tight text-white mb-3"
      >
        Tu gimnasio de hotel
        <br />
        <span className="bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400" style={{ color: "rgba(0,0,0,0)" }}>
          es tu santuario.
        </span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, ease: [0.32, 0.72, 0, 1] }}
        className="text-white/50 text-[15px] leading-relaxed mb-12 max-w-[280px]"
      >
        AI analiza el equipamiento de tu gimnasio de hotel y crea una rutina personalizada en segundos.
      </motion.p>

      <motion.button
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45, ease: [0.32, 0.72, 0, 1] }}
        whileTap={{ scale: 0.96 }}
        onClick={onNext}
        className="w-full max-w-xs py-4 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-semibold text-[17px] shadow-lg shadow-blue-500/40 active:opacity-90 transition-opacity"
      >
        Comenzar ✦
      </motion.button>
    </div>
  );
}
