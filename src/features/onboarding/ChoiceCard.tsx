"use client";

import { motion } from "framer-motion";
import { ReactNode } from "react";

interface ChoiceCardProps {
  children: ReactNode;
  selected: boolean;
  onSelect: () => void;
  icon?: ReactNode;
  subtitle?: string;
}

function triggerHaptic() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(10);
  }
}

export function ChoiceCard({ children, selected, onSelect, icon, subtitle }: ChoiceCardProps) {
  return (
    <motion.button
      type="button"
      onClick={() => {
        onSelect();
        triggerHaptic();
      }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      style={
        selected
          ? { 
              borderColor: "rgba(0,0,0,0)", 
              color: "#ffffff", 
              boxShadow: "0 10px 40px rgba(0, 122, 255, 0.3)",
              background: "linear-gradient(135deg, #007AFF 0%, #5856D6 100%)" 
            }
          : { 
              borderColor: "rgba(255,255,255,0.1)", 
              backgroundColor: "rgba(255,255,255,0.05)", 
              color: "rgba(255,255,255,0.8)" 
            }
      }
      className="relative w-full flex items-center gap-4 px-5 py-4 rounded-2xl border text-left transition-all duration-200 focus:outline-none active:scale-95"
    >
      {/* Selection glow ring */}
      {selected && (
        <motion.div
          className="absolute inset-0 rounded-2xl ring-2 ring-blue-400/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
        />
      )}

      {icon && (
        <span className={`text-2xl flex-shrink-0 ${selected ? "text-white" : "text-white/60"}`}>
          {icon}
        </span>
      )}

      <div className="flex flex-col min-w-0">
        <span className="font-semibold text-base leading-snug">{children}</span>
        {subtitle && (
          <span className={`text-xs mt-0.5 ${selected ? "text-white/80" : "text-white/40"}`}>
            {subtitle}
          </span>
        )}
      </div>

      {/* Checkmark */}
      {selected && (
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="ml-auto flex-shrink-0 w-6 h-6 rounded-full bg-white/25 flex items-center justify-center"
        >
          <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
            <path
              d="M1 5L4.5 8.5L11 1.5"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>
      )}
    </motion.button>
  );
}
