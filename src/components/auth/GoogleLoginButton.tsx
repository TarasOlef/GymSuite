"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * GoogleLoginButton (Client Component)
 * Triggers OAuth directly on the client to ensure maximum reliability on mobile browsers.
 */
export default function GoogleLoginButton() {
  const handleLogin = async () => {
    const supabase = createClient();
    
    console.log('--- [CLIENT AUTH TRIGGER] ---');
    console.log('Origin:', window.location.origin);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    if (error) {
      console.error("Client-side auth error:", error.message);
      alert("Error al iniciar sesión: " + error.message);
    }
    
    // El navegador navegará automáticamente a data.url si no hay error
  };

  return (
    <button
      onClick={handleLogin}
      className="w-full h-14 bg-white text-black font-black text-lg rounded-[28px] flex items-center justify-center active:scale-[0.97] transition-all shadow-[0_20px_40px_rgba(255,255,255,0.1)]"
    >
      Comenzar / Iniciar Sesión ✦
    </button>
  );
}
