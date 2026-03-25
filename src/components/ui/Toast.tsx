"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect } from "react";

interface ToastProps {
  message: string;
  type?: "error" | "success" | "info";
  isVisible: boolean;
  onClose: () => void;
  duration?: number;
  showLogo?: boolean;
}

/**
 * iOS-style Toast notification that drops down from the top.
 * Automatically dismisses after `duration` ms.
 */
export function Toast({
  message,
  type = "info",
  isVisible,
  onClose,
  duration = 4000,
  showLogo = false,
}: ToastProps) {
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(onClose, duration);
      return () => clearTimeout(timer);
    }
  }, [isVisible, duration, onClose]);

  const colors = {
    error: { bg: "rgba(255, 59, 48, 0.15)", border: "rgba(255, 59, 48, 0.3)", icon: "#FF3B30", text: "#FF453A" },
    success: { bg: "rgba(255, 215, 0, 0.15)", border: "rgba(255, 215, 0, 0.35)", icon: "#FFD700", text: "#FFD700" },
    info: { bg: "rgba(0, 229, 255, 0.15)", border: "rgba(0, 229, 255, 0.35)", icon: "#00E5FF", text: "#00E5FF" },
  };

  const style = colors[type];

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="fixed top-0 left-0 right-0 z-50 flex justify-center px-4"
          style={{ paddingTop: "env(safe-area-inset-top, 16px)" }}
        >
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl overflow-hidden relative min-w-[280px] max-w-sm"
            style={{
              background: "rgba(20, 20, 22, 0.85)",
              backdropFilter: "blur(24px) saturate(1.5)",
              WebkitBackdropFilter: "blur(24px) saturate(1.5)",
              border: `1px solid ${style.border}`,
            }}
          >
            {/* Subtle glow behind the icon */}
            <div
              className="absolute left-4 w-6 h-6 rounded-full blur-md opacity-40 pointer-events-none"
              style={{ background: style.icon }}
            />
            
            {showLogo && (
              <img
                src="/gymsuite-logo.png"
                alt=""
                draggable={false}
                className="absolute left-2 top-2 w-5 h-5 opacity-35 pointer-events-none"
                style={{ filter: "brightness(0) invert(1) saturate(0) contrast(1.2)" }}
              />
            )}

            <div className="shrink-0 relative z-10">
              {type === "error" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={style.icon} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              )}
              {type === "success" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={style.icon} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              )}
              {type === "info" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={style.icon} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              )}
            </div>
            <p className="text-[14px] font-semibold tracking-tight relative z-10" style={{ color: "white" }}>
              {message}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
