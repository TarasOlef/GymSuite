import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import GoogleLoginButton from "@/components/auth/GoogleLoginButton";
import { resolvePostLoginDefaultPathForServer } from "@/lib/auth/postLoginRedirect";

/**
 * LoginPage: Titanium Refactor
 * Optimized for mobile auth reliability.
 */
export default async function LoginPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    const path = await resolvePostLoginDefaultPathForServer(user.id);
    redirect(path);
  }

  return (
    <div className="flex flex-col items-center justify-between min-h-[100dvh] bg-black text-white px-6 pt-[env(safe-area-inset-top,24px)] pb-[calc(env(safe-area-inset-bottom,20px)+10px)] relative overflow-hidden">
      
      {/* Dynamic Background */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-600/10 blur-[150px] rounded-full" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-blue-900/10 blur-[150px] rounded-full" />
      </div>

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center pt-3">
        
        {/* Branding */}
        <div className="flex flex-col items-center gap-4">
          <div className="w-20 h-20 rounded-[24px] overflow-hidden border border-white/10 shadow-2xl backdrop-blur-xl">
            <img src="/gymsuite-logo.png" alt="GymSuite Logo" className="w-full h-full object-cover" draggable={false} />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-[2rem] font-black tracking-tight text-white">
              GymSuite
            </h1>
            <p className="text-zinc-500 font-bold text-sm uppercase tracking-[0.2em]">
              GymSuite Titanium
            </p>
          </div>
        </div>
        
        {/* Main CTA */}
        <div className="w-full space-y-4 mt-8 rounded-[24px] border border-white/10 bg-white/[0.03] backdrop-blur-xl p-4">
          <GoogleLoginButton />
          
          <div className="px-2">
             <p className="text-zinc-600 text-[11px] leading-relaxed font-medium">
              Al continuar, aceptas que analicemos el equipamiento de tu hotel mediante IA biomecánica.
            </p>
          </div>
        </div>

      </div>

      {/* Footer Branding */}
      <div className="w-full text-center pt-4">
        <span className="text-[10px] uppercase font-black tracking-[0.3em] text-zinc-800">
          Impulsado por DeepMind Labs
        </span>
      </div>
    </div>
  );
}
