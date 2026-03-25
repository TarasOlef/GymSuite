import { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import SplashScreen from "@/components/layout/SplashScreen";

/**
 * AppShell wraps the entire application.
 * On mobile devices, it fills the screen perfectly.
 * On tablets/desktop, it constrains the layout to a mobile aspect ratio (max-w-md),
 * centering it on a dark sophisticated background, giving it a premium app feel globally.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-[#050505] flex justify-center selection:bg-apple-blue/30 selection:text-white">
      {/* 
        The core mobile container 
        - Constrains width to standard mobile sizes on large screens
        - Fills width on mobile screens
        - Hidden overflow for horizontal to prevent accidental swipes on desktop
        - Enforces structural strictness for iOS safe areas down the tree
      */}
      <MotionConfig
        reducedMotion="user"
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      >
      <div 
        className="w-full h-full min-h-[100dvh] max-w-[440px] bg-black shadow-2xl relative overflow-hidden flex flex-col"
        style={{
          boxShadow: "0 0 120px rgba(0,0,0,0.8)"
        }}
      >
        {/* Splash de marca en la primera entrada de la sesión (landing / rutas públicas) */}
        <SplashScreen />
        {children}
      </div>
      </MotionConfig>
    </div>
  );
}
