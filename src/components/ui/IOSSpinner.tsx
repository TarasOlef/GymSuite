"use client";

import { motion } from "framer-motion";

/**
 * iOS-style 12-spoke activity indicator.
 * Refined for flexible use in different sizes and colors.
 */
export const IOSSpinner = ({ color = "black", className = "w-5 h-5" }: { color?: string; className?: string }) => (
  <div className={`relative shrink-0 ${className}`}>
    {Array.from({ length: 12 }, (_, i) => (
      <motion.div
        key={i}
        className="absolute rounded-full"
        style={{
          backgroundColor: color,
          width: "10%",
          height: "25%",
          top: "50%",
          left: "50%",
          marginLeft: "-5%",
          transformOrigin: "center -150%",
          transform: `rotate(${i * 30}deg) translateY(-100%)`,
        }}
        animate={{ opacity: [0.15, 1, 0.15] }}
        transition={{
          duration: 1,
          repeat: Infinity,
          delay: (i / 12) * 1,
          ease: "linear",
        }}
      />
    ))}
  </div>
);
