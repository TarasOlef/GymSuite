"use client";

export const dynamic = "force-dynamic";

import { useEffect, useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";

import { createClient } from "@/lib/supabase/client";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { ProgressBar } from "@/features/onboarding/ProgressBar";
import { Step1Welcome } from "@/features/onboarding/steps/Step1Welcome";
import { Step2Days } from "@/features/onboarding/steps/Step2Days";
import { Step3Time } from "@/features/onboarding/steps/Step3Time";
import { Step4Goal } from "@/features/onboarding/steps/Step4Goal";
import { Step5Level } from "@/features/onboarding/steps/Step5Level";
import { Step6Name } from "@/features/onboarding/steps/Step6Name";
import { Step6Assessment } from "@/features/onboarding/steps/Step6Assessment";
import { Step7Loading } from "@/features/onboarding/steps/Step7Loading";
import { Step8Auth } from "@/features/onboarding/steps/Step8Auth";
import { finalizeOnboarding } from "@/app/actions/finalizeOnboarding";

// -----------------------------------------------------------
// Framer Motion variants — iOS spring slide
// -----------------------------------------------------------
const SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    x: dir > 0 ? 42 : -42,
    opacity: 0,
    filter: "blur(6px)",
  }),
  center: {
    x: 0,
    opacity: 1,
    filter: "blur(0px)",
  },
  exit: (dir: number) => ({
    x: dir > 0 ? -38 : 38,
    opacity: 0,
    filter: "blur(6px)",
  }),
};

const SPRING = {
  type: "spring" as const,
  stiffness: 240,
  damping: 28,
  mass: 0.82,
};

// -----------------------------------------------------------
// Confetti burst
// -----------------------------------------------------------
function fireConfetti() {
  const count = 120;
  const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 };
  const fire = (particleRatio: number, opts: confetti.Options) => {
    confetti({
      ...defaults,
      ...opts,
      particleCount: Math.floor(count * particleRatio),
      colors: ["#007AFF", "#5856D6", "#FF2D55", "#34C759", "#FFCC00"],
    });
  };
  fire(0.25, { origin: { y: 0.6 } });
  fire(0.2, { origin: { y: 0.7 }, angle: 120 });
  fire(0.2, { origin: { y: 0.7 }, angle: 60 });
  setTimeout(() => fire(0.15, { origin: { y: 0.5 } }), 200);
}

// -----------------------------------------------------------
// Main page
// -----------------------------------------------------------
export default function OnboardingPage() {
  const { step, direction, nextStep, prevStep, data, reset, setField } = useOnboardingStore();
  const router = useRouter();
  const [isFinishing, setIsFinishing] = useState(false);
  const [mounted] = useState(true);
  const [hasExistingName, setHasExistingName] = useState(false);

  // Step 8 auto-advance: simulate a 3-second loading interstitial
  useEffect(() => {
    if (step !== 8) return;
    const timeout = setTimeout(() => {
      nextStep();
    }, 3000);
    return () => clearTimeout(timeout);
  }, [step, nextStep]);

  // Si el usuario ya tiene nombre en perfil, no lo volvemos a pedir.
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const supabase = createClient();
        const { data: auth } = await supabase.auth.getUser();
        const user = auth.user;
        if (!user) return;
        const { data: profileRaw } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single();
        const profile = profileRaw as unknown as { full_name?: unknown } | null;
        const fullName = typeof profile?.full_name === "string" ? profile.full_name.trim() : "";
        if (cancelled) return;
        if (fullName.length > 0) {
          setField("name", fullName);
          setHasExistingName(true);
        }
      } catch {
        // ignore
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [setField]);

  useEffect(() => {
    if (step === 7 && hasExistingName) {
      nextStep();
    }
  }, [hasExistingName, nextStep, step]);

  const handleFinalize = useCallback(async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    try {
      // Lazily get the current user from the browser Supabase client
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { 
        console.warn("[ONBOARDING] No active user! Redirecting to login to save progress.");
        router.push("/login?redirect=/onboarding");
        setIsFinishing(false); 
        return; 
      }

      fireConfetti();
      
      // Trigger Server Action to ONLY update the database profile (no image to upload here anymore, that happens in /scan)
      const result = await finalizeOnboarding({
        data,
        publicUrl: "",
        userId: user.id,
      });

      if (result?.error) {
        console.error("[ONBOARDING] DB update error:", result.error);
        setIsFinishing(false);
      } else {
        reset();
        router.push("/scan");
      }
    } catch (err) {
      console.error("[ONBOARDING] Finalize error:", err);
      setIsFinishing(false);
    }
  }, [data, isFinishing, reset, router]);

  // Step 9 completion → trigger finalize
  const handleStep9Next = useCallback(() => {
    handleFinalize();
  }, [handleFinalize]);

  const handleNext = useCallback(() => {
    if (step === 9) {
      handleStep9Next();
      return;
    }
    nextStep();
  }, [step, nextStep, handleStep9Next]);

  const showBackButton = step > 1 && step < 9 && !(step === 8 && hasExistingName);

  const stepMap: Record<number, React.ReactNode> = {
    1: <Step1Welcome key={1} onNext={handleNext} />,
    2: <Step2Days key={2} />,
    3: <Step3Time key={3} />,
    4: <Step4Goal key={4} />,
    5: <Step5Level key={5} />,
    6: <Step6Assessment key={6} />,
    7: <Step6Name key={7} onNext={handleNext} />,
    8: <Step7Loading key={8} />,
    9: <Step8Auth key={9} onNext={handleStep9Next} />,
  };

  // Steps that show a bottom Continue button (not welcome, not name, not loading, not camera)
  const showContinueButton = step >= 2 && step <= 5;

  if (!mounted) {
    return (
      <div
        className="fixed inset-0 flex flex-col overflow-hidden"
        style={{ background: "linear-gradient(180deg, #0a0a0f 0%, #0d0d1a 100%)" }}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 flex flex-col overflow-hidden"
      style={{ background: "linear-gradient(180deg, #0a0a0f 0%, #0d0d1a 100%)" }}
    >
      {/* Back button */}
      {showBackButton && (
        <motion.button
          type="button"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={prevStep}
          className="absolute top-[calc(env(safe-area-inset-top)+20px)] left-4 z-20 p-2 rounded-full bg-white/10 backdrop-blur-sm"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path
              d="M13 16L7 10L13 4"
              stroke="white"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.button>
      )}

      {/* Animated step container */}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence custom={direction} mode="wait">
          <motion.div
            key={step}
            custom={direction}
            variants={SLIDE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SPRING}
            className="absolute inset-0 flex flex-col pt-[12vh]"
          >
            {stepMap[step]}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Generic Continue button for choice steps */}
      <div className="w-full flex flex-col pt-4">
        <ProgressBar currentStep={step} />
        
        {showContinueButton && (
          <div className="px-5 py-8 pb-safe-bottom">
            <motion.button
              type="button"
              layout
              whileTap={{ scale: 0.96 }}
              onClick={handleNext}
              className="w-full py-4 rounded-2xl bg-white text-black font-black text-[17px] shadow-[0_20px_40px_rgba(255,255,255,0.1)] transition-all active:scale-[0.98]"
            >
              Continuar ✦
            </motion.button>
          </div>
        )}
      </div>

      {/* Finishing overlay */}
      <AnimatePresence>
        {isFinishing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className="text-white text-center"
            >
              <p className="text-lg font-semibold">Configurando tu perfil...</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
