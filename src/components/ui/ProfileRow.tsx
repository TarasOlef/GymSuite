import React from "react";
import { motion } from "framer-motion";

interface ProfileRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  delay: number;
}

/**
 * Titanium-styled Profile Row component for User Assessments.
 */
export const ProfileRow = ({ icon, label, value, delay }: ProfileRowProps) => (
  <motion.div
    initial={{ opacity: 0, x: -8 }}
    animate={{ opacity: 1, x: 0 }}
    transition={{ duration: 0.5, delay, ease: [0.23, 1, 0.32, 1] }}
    className="flex items-center gap-4"
  >
    <div className="w-9 h-9 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-500 shrink-0">
      {icon}
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest leading-none mb-0.5">
        {label}
      </p>
      <p className="text-white font-semibold text-[15px] leading-tight truncate">{value}</p>
    </div>
  </motion.div>
);
