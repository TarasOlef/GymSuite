"use client";

import { Button } from "@/components/ui/Button";
import Link from "next/link";

export default function LandingContent() {
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div
        className="flex flex-col items-center px-6"
        style={{ paddingTop: "env(safe-area-inset-top, 20px)" }}
      >
        <div className="relative mb-6 w-[72px] h-[72px] rounded-[22px] overflow-hidden border border-white/10 shadow-[0_16px_34px_rgba(0,0,0,0.5)]">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: "radial-gradient(circle at 35% 25%, rgba(0,229,255,0.30) 0%, transparent 55%)" }}
          />
          <img src="/gymsuite-logo.png" alt="GymSuite Logo" className="w-full h-full object-cover" draggable={false} />
        </div>

        <h1 className="text-[clamp(2.6rem,14vw,4.4rem)] font-black tracking-tighter leading-none text-white text-center bg-gradient-to-r from-white via-[#D9FAFF] to-[#00E5FF] bg-clip-text text-transparent">
          GymSuite
        </h1>
      </div>

      <div className="mt-5 flex flex-col items-center px-8">
        <p className="text-zinc-500 text-[17px] font-medium text-center leading-relaxed">
          Tu entrenamiento premium, estés donde estés.
        </p>
      </div>

      <div className="flex-1" />

      <div className="w-full px-5 pb-[calc(env(safe-area-inset-bottom,20px)+10px)] pt-3">
        <div className="w-full px-4 pt-4 pb-3 rounded-[26px] backdrop-blur-xl bg-white/[0.03] border border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.35)]">
          <Link href="/onboarding" className="block w-full">
            <Button
              className="w-full h-16 bg-white text-black rounded-[20px] font-bold text-lg shadow-2xl"
              size="lg"
              style={{
                transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
                boxShadow:
                  "0 0 0 1px rgba(255,255,255,0.25), 0 0 28px rgba(0,229,255,0.22), 0 0 44px rgba(255,204,0,0.18), 0 20px 42px rgba(255,255,255,0.10)",
              }}
            >
              Crear rutina
            </Button>
          </Link>

          <Link href="/auth/login" className="block w-full">
            <Button
              variant="ghost"
              className="text-zinc-400 h-12 mt-1 text-center w-full font-medium hover:bg-white/[0.04] rounded-2xl"
            >
              ¿Ya tienes cuenta? Iniciar sesión
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
