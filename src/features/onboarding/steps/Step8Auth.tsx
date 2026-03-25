"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { createClient } from "@/lib/supabase/client";
import CinematicLoader from "@/components/ui/CinematicLoader";

interface StepProps {
  onNext: () => void;
}

/**
 * Step8Auth: Mandatory Account Creation
 * Saves preferences to a cookie, then triggers Supabase OAuth so that 
 * /auth/callback can link the preferences to the new user.
 */
export function Step8Auth({ onNext }: StepProps) {
  const { data } = useOnboardingStore();
  const [isLoading, setIsLoading] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const checkUser = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setIsLoggedIn(true);
    };
    checkUser();
  }, []);

  const handleAction = async () => {
    setIsLoading(true);
    if (isLoggedIn) {
      onNext();
      return;
    }
    
    // 1. Serialize onboarding data into a short-lived cookie 
    // This allows /auth/callback to read it and upsert the profile.
    const payload = encodeURIComponent(JSON.stringify(data));
    document.cookie = `gymsuite_onboarding=${payload}; path=/; max-age=3600; SameSite=Lax`;
    // Si OAuth pierde el query `next`, el callback usa esta cookie para ir a /scan
    document.cookie = `gymsuite_auth_next=${encodeURIComponent("/scan")}; path=/; max-age=3600; SameSite=Lax`;

    // 2. Trigger Supabase OAuth
    const supabase = createClient();
    
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/scan")}`,
      },
    });

    if (error) {
      console.error("[ONBOARDING] OAuth Error:", error.message);
      setIsLoading(false);
      alert("No se pudo iniciar sesión. Por favor, inténtalo de nuevo.");
    }
  };

  return (
    <div className="flex flex-col h-full px-6 pt-2 pb-8 items-center text-center">
      {isLoading ? <CinematicLoader overlay city="tu ciudad" /> : null}
      {/* Header */}
      <h2 className="text-[1.75rem] font-black tracking-tight text-white mb-3 mt-8 leading-tight">
        Guarda tu <br />
        Perfil de IA
      </h2>
      <p className="text-zinc-500 text-[15px] font-medium leading-relaxed max-w-sm mb-12">
        {isLoggedIn 
          ? "Tu perfil IA ya está listo. Vamos a escanear el gimnasio de tu hotel para generar tu rutina."
          : "Crea tu cuenta gratuita para guardar tus preferencias antes de escanear el gimnasio de tu hotel."
        }
      </p>

      {/* Main Viewport */}
      <div className="flex-1 w-full flex flex-col items-center justify-center gap-6">
        <div className="w-24 h-24 rounded-[32px] bg-gradient-to-br from-blue-500 to-indigo-600 shadow-2xl shadow-blue-500/40 flex items-center justify-center mb-4">
           <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
             <path d="M12 12C14.7614 12 17 9.76142 17 7C17 4.23858 14.7614 2 12 2C9.23858 2 7 4.23858 7 7C7 9.76142 9.23858 12 12 12Z" fill="white"/>
             <path d="M12.0002 14.5C6.99016 14.5 2.91016 17.92 2.91016 22C2.91016 22.28 3.13016 22.5 3.41016 22.5H20.5902C20.8702 22.5 21.0902 22.28 21.0902 22C21.0902 17.92 17.0102 14.5 12.0002 14.5Z" fill="white"/>
           </svg>
        </div>
      </div>

      <div className="w-full mt-auto mb-4 relative z-10">
        <motion.button
          onClick={handleAction}
          disabled={isLoading}
          whileTap={{ scale: 0.96 }}
          className="w-full py-4 px-6 rounded-[24px] bg-white text-black font-bold text-[17px] flex items-center justify-center gap-3 shadow-[0_20px_40px_rgba(255,255,255,0.1)] transition-all relative overflow-hidden disabled:opacity-70 disabled:scale-100"
        >
          {isLoading ? (
            <span className="font-bold text-[17px]">Creando tu Suite...</span>
          ) : isLoggedIn ? (
            "Continuar al Escáner ✦"
          ) : (
            <>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25C22.56 11.47 22.49 10.72 22.36 10H12V14.26H17.92C17.66 15.63 16.88 16.78 15.68 17.58V20.34H19.25C21.34 18.42 22.56 15.6 22.56 12.25Z" fill="#4285F4"/>
                <path d="M12 23C14.97 23 17.46 22.02 19.25 20.34L15.68 17.58C14.71 18.23 13.46 18.63 12 18.63C9.17 18.63 6.78 16.72 5.92 14.16H2.23V17.02C4.03 20.59 7.72 23 12 23Z" fill="#34A853"/>
                <path d="M5.92 14.16C5.7 13.51 5.58 12.77 5.58 12C5.58 11.23 5.7 10.49 5.92 9.84V6.98H2.23C1.49 8.45 1.05 10.17 1.05 12C1.05 13.83 1.49 15.55 2.23 17.02L5.92 14.16Z" fill="#FBBC05"/>
                <path d="M12 5.38C13.62 5.38 15.06 5.94 16.21 7.03L19.33 3.91C17.45 2.15 14.97 1 12 1C7.72 1 4.03 3.41 2.23 6.98L5.92 9.84C6.78 7.28 9.17 5.38 12 5.38Z" fill="#EA4335"/>
              </svg>
              Continuar con Google
            </>
          )}
        </motion.button>
        </div>

      
    </div>
  );
}
