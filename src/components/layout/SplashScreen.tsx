"use client";

import { useState, useEffect, useLayoutEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";

/**
 * Splash de marca — solo en `/`, una vez por sesión.
 * Estado inicial cubre el primer frame (evita flash de la landing al cerrar sesión o recargar).
 */
export default function SplashScreen() {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(() => {
    if (typeof window === "undefined") {
      return pathname === "/" || pathname === "";
    }
    if (pathname.startsWith("/onboarding")) return false;
    if (pathname !== "/" && pathname !== "") return false;
    // Cliente: mismo criterio que SSR para hidratar sin parpadeo; sessionStorage se aplica en useLayoutEffect.
    return true;
  });
  const reduceMotion = useReducedMotion();

  // Si ya vio el splash en esta pestaña, ocultar antes del primer paint (evita 1 frame de landing).
  useLayoutEffect(() => {
    if (pathname.startsWith("/onboarding")) {
      setIsLoading(false);
      return;
    }
    if (pathname !== "/" && pathname !== "") {
      setIsLoading(false);
      return;
    }
    try {
      if (window.sessionStorage.getItem("hh_splash_seen")) {
        setIsLoading(false);
      }
    } catch {
      setIsLoading(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!isLoading) return;
    if (pathname.startsWith("/onboarding")) return;
    if (pathname !== "/" && pathname !== "") return;

    try {
      if (window.sessionStorage.getItem("hh_splash_seen")) return;
    } catch {
      // sessionStorage no disponible: seguimos y mostramos temporizador
    }

    const t = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem("hh_splash_seen", "true");
      } catch {
        // ignore
      }
      setIsLoading(false);
    }, 2400);

    return () => window.clearTimeout(t);
  }, [isLoading, pathname]);

  const tEnter = reduceMotion ? 0.01 : 0.55;
  const tExit = reduceMotion ? 0.01 : 0.65;

  return (
    <AnimatePresence>
      {isLoading && (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: tExit, ease: [0.32, 0.72, 0, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center pointer-events-none overflow-hidden"
          style={{
            background:
              "radial-gradient(ellipse 120% 80% at 50% -20%, rgba(0,122,255,0.12) 0%, transparent 55%), radial-gradient(ellipse 90% 60% at 80% 100%, rgba(255,204,0,0.06) 0%, transparent 45%), linear-gradient(180deg, #030304 0%, #000000 100%)",
          }}
        >
          {/* Textura muy sutil */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.035]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
            }}
          />

          <div className="relative flex flex-col items-center px-8">
            {/* Halo detrás del logo */}
            <motion.div
              aria-hidden
              className="absolute left-1/2 top-[22%] -translate-x-1/2 -translate-y-1/2 w-[200px] h-[200px] rounded-full blur-3xl"
              style={{
                background:
                  "radial-gradient(circle at 50% 50%, rgba(0,122,255,0.22) 0%, rgba(0,229,255,0.08) 35%, transparent 70%)",
              }}
              animate={
                reduceMotion
                  ? {}
                  : { opacity: [0.55, 0.85, 0.55], scale: [0.96, 1.02, 0.96] }
              }
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            />

            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: tEnter, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center"
            >
              <div className="relative mb-6">
                <div
                  className="absolute -inset-1 rounded-[28px] opacity-40"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(255,255,255,0.14) 0%, transparent 50%, rgba(0,122,255,0.2) 100%)",
                    boxShadow: "0 0 0 1px rgba(255,255,255,0.08) inset",
                  }}
                />
                <div className="relative w-[88px] h-[88px] rounded-[26px] overflow-hidden border border-white/[0.12] shadow-[0_24px_80px_-20px_rgba(0,0,0,0.85)]">
                  <img
                    src="/gymsuite-logo.png"
                    alt=""
                    className="w-full h-full object-cover"
                    draggable={false}
                  />
                </div>
              </div>

              <h1
                className="text-[1.65rem] font-semibold tracking-[-0.03em] text-white"
                style={{ fontFeatureSettings: '"ss01", "cv11"' }}
              >
                GymSuite
              </h1>
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.38em] text-zinc-500">
                Fitness
              </p>

              {/* Barra de progreso mínima */}
              <motion.div
                className="mt-10 h-[2px] w-28 overflow-hidden rounded-full bg-white/[0.06]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15, duration: 0.4 }}
              >
                <motion.div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-[#007AFF] via-[#5AC8FA] to-[#FFD60A]"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    duration: reduceMotion ? 0.01 : 1.85,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              </motion.div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
