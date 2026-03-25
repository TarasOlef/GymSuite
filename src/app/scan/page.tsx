"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import imageCompression from "browser-image-compression";
import CinematicLoader from "@/components/ui/CinematicLoader";
import { Camera, Image as ImageIcon, Sparkles, ChevronLeft, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const APPLE_SPRING = { type: "spring" as const, stiffness: 260, damping: 28, mass: 0.8 };

/**
 * ScanPage: Edición Titanium Forense
 * Añadimos logs ultra-verbosos para rastrear bloqueos de subida.
 */
export default function ScanPage() {
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);

  const scanMessages = useMemo(
    () => [
      "Sincronizando con tu IA...",
      "Diseñando tu volumen de entrenamiento...",
      "Optimizando periodización...",
    ],
    []
  );
  const [scanMessageIndex, setScanMessageIndex] = useState(0);

  // Mensajes de error devueltos desde /generating
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorCode = params.get("error");
    if (!errorCode) return;

    if (errorCode === "not_a_gym") {
      const stored = (() => {
        try {
          return sessionStorage.getItem("last_scan_error");
        } catch {
          return null;
        }
      })();
      const fallback =
        "No pudimos confirmar que es una sala de entrenamiento. Haz una foto más amplia del gimnasio (pesas, máquinas o cardio) con buena luz.";
      setErrorMsg(typeof stored === "string" && stored.trim().length > 0 ? stored : fallback);
      return;
    }
  }, []);

  const scanCycleMs = 5200;
  const laserDurationS = scanCycleMs / 1000;

  const [scanBoxes, setScanBoxes] = useState<
    Array<{ id: string; leftPct: number; topPct: number; widthPct: number; heightPct: number; label: string }>
  >([]);

  const withTimeout = async <T,>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(timeoutMessage)), ms);
      });
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  };

  const retryAsync = async <T,>(fn: () => Promise<T>, attempts: number): Promise<T> => {
    let lastError: unknown = null;
    for (let i = 0; i < attempts; i++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
      }
    }
    if (lastError instanceof Error) throw lastError;
    throw new Error("Error inesperado durante la operación.");
  };

  const handleCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      console.log("[SCAN] No file selected.");
      return;
    }

    console.log(`[SCAN] File selected: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
    setErrorMsg(null);
    setIsProcessing(true);

    try {
      // Forzar un renderizado de React para mostrar el overlay "Titanium" ANTES de bloquear el thread
      await new Promise(resolve => setTimeout(resolve, 150));

      // 1. Compresión
      console.log("[SCAN] Starting image compression...");
      setStatus("Comprimiendo imagen...");
      
      const options = {
        maxSizeMB: 0.8,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
        initialQuality: 0.7,
      };

      const compressedFile = await imageCompression(file, options);
      console.log(`[SCAN] Compression complete: ${(compressedFile.size / 1024 / 1024).toFixed(2)} MB`);

      // Preview inmediato (optimistic UI) para que el usuario sienta “instant scan”
      try {
        if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current);
        const objectUrl = URL.createObjectURL(compressedFile);
        previewObjectUrlRef.current = objectUrl;
        setPreviewUrl(objectUrl);
      } catch {
        // ignore preview failures
      }
      
      // 2. Auth Check
      setStatus("Verificando identidad...");
      const supabase = createClient();
      console.log("[SCAN] Checking Supabase session...");
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (authError || !user) {
        console.error("[SCAN] Auth error or no user found:", authError);
        throw new Error("No hay sesión activa. Por favor, inicia sesión de nuevo.");
      }
      console.log("[SCAN] User authenticated:", user.id);

      // 3. Storage Upload
      setStatus("Subiendo a la nube...");
      const fileName = `${user.id}/${Date.now()}.webp`;
      console.log(`[SCAN] Uploading to bucket 'gym-photos' as ${fileName}...`);
      
      const { data, error: uploadError } = await retryAsync(async () => {
        return await withTimeout(
          supabase.storage
            .from("gym-photos")
            .upload(fileName, compressedFile, {
              contentType: "image/webp",
              cacheControl: "3600",
              upsert: false,
            }),
          30000,
          "Timeout al subir la imagen."
        );
      }, 2);

      if (uploadError) {
        console.error("[SCAN] Storage upload error details:", uploadError);
        // Si el error es 404, es que el bucket no existe
        if (typeof uploadError === "object" && uploadError !== null && "status" in uploadError) {
          const maybeStatus = (uploadError as { status?: unknown }).status;
          if (maybeStatus === 404) {
          throw new Error("El sistema de almacenamiento no está configurado (Bucket 'gym-photos' no encontrado).");
          }
        }
        throw uploadError;
      }

      console.log("[SCAN] Upload successful:", data?.path);

      // 4. Get Public URL
      const { data: { publicUrl } } = supabase.storage
        .from("gym-photos")
        .getPublicUrl(fileName);
      
      console.log("[SCAN] Public URL generated:", publicUrl);

      setStatus("Analizando equipos...");
      
      // Redirección con URL explícita para evitar bloqueos por caché de Storage
      console.log("[SCAN] Redirecting to Generating Page...");
      setStatus("Lanzando motor IA...");
      sessionStorage.setItem(
        "last_scan_public_url",
        JSON.stringify({ imgUrl: publicUrl, at: Date.now() })
      );
      router.push(`/generating?imgUrl=${encodeURIComponent(publicUrl)}`);

    } catch (err: unknown) {
      console.error("[SCAN] FATAL ERROR:", err);
      const message = err instanceof Error ? err.message : "Error inesperado al procesar la imagen.";
      setErrorMsg(message);
      setIsProcessing(false);
    }
  };

  // Rotación de mensajes (cada ~2s) con micro-hápticos.
  useEffect(() => {
    if (!isProcessing) return;
    setScanMessageIndex(0);

    const id = window.setInterval(() => {
      setScanMessageIndex((i) => {
        const next = (i + 1) % scanMessages.length;
        try {
          if ("vibrate" in navigator) navigator.vibrate(10);
        } catch {
          // ignore
        }
        return next;
      });
    }, 2000);

    return () => window.clearInterval(id);
  }, [isProcessing, scanMessages.length]);

  // Bounding boxes pseudo-IA aleatorias mientras analizamos.
  useEffect(() => {
    if (!isProcessing) return;

    const labels = ["Analizando poleas...", "Detectando rack de mancuernas...", "Calculando vectores de carga..."];
    const id = window.setInterval(() => {
      const count = 2 + Math.floor(Math.random() * 2); // 2-3
      const picks = [...labels].sort(() => Math.random() - 0.5).slice(0, count);

      const nextBoxes = picks.map((label, idx) => {
        const leftPct = 12 + Math.random() * (76 - idx * 3);
        const topPct = 10 + Math.random() * 75;
        const widthPct = 18 + Math.random() * 16;
        const heightPct = 8 + Math.random() * 14;
        return {
          id: `${Date.now()}_${idx}`,
          leftPct,
          topPct,
          widthPct,
          heightPct,
          label,
        };
      });

      setScanBoxes(nextBoxes);
    }, 820);

    return () => window.clearInterval(id);
  }, [isProcessing]);

  // Micro-vibración por ciclo completo del láser.
  useEffect(() => {
    if (!isProcessing) return;
    const id = window.setInterval(() => {
      try {
        if ("vibrate" in navigator) navigator.vibrate(10);
      } catch {
        // ignore
      }
    }, scanCycleMs);
    return () => window.clearInterval(id);
  }, [isProcessing, scanCycleMs]);

  // Limpieza del object URL de preview
  useEffect(() => {
    return () => {
      if (previewObjectUrlRef.current) {
        try {
          URL.revokeObjectURL(previewObjectUrlRef.current);
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return (
    <div className="h-full flex flex-col justify-between py-2 sm:py-8">
      {isProcessing ? <CinematicLoader overlay city="tu ciudad" /> : null}
      
      <header className="w-full flex items-center justify-between shrink-0 mb-6">
        <button 
          onClick={() => router.back()}
          className="p-2 -ml-2 text-zinc-500 active:text-white transition-colors"
        >
          <ChevronLeft className="w-7 h-7" />
        </button>
        <div className="flex flex-col items-center">
          <h1 className="text-xl font-black tracking-tight text-white/90">Escáner IA</h1>
          <div className="flex items-center gap-2 mt-1">
            <div className="w-1 h-1 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,1)]" />
            <span className="text-[10px] uppercase font-black tracking-[0.25em] text-zinc-600">
              Titanium Forense
            </span>
          </div>
        </div>
        <div className="w-10" />
      </header>

      <main className="flex-1 flex flex-col items-center justify-center w-full max-w-sm mx-auto p-4">
        {errorMsg ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: APPLE_EASE }}
            className="w-full p-6 rounded-[32px] bg-red-500/10 border border-red-500/20 text-center space-y-4"
          >
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
            <h3 className="text-red-500 font-bold">Error de Procesamiento</h3>
            <p className="text-red-500/70 text-sm leading-relaxed">
              {errorMsg}
            </p>
            <button 
              onClick={() => {
                setErrorMsg(null);
                try {
                  sessionStorage.removeItem("last_scan_error");
                } catch {
                  // ignore
                }
                router.replace("/scan");
              }}
              className="px-6 py-2 bg-red-500 text-white rounded-full text-xs font-bold uppercase tracking-widest"
            >
              Reintentar
            </button>
          </motion.div>
        ) : previewUrl ? (
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.55, ease: APPLE_EASE }}
            className="relative w-full aspect-[3/4] bg-zinc-900/20 rounded-[48px] border border-white/10 flex items-center justify-center overflow-hidden shadow-[0_40px_80px_-30px_rgba(0,0,0,0.65)]"
          >
            {/* Blur background layer */}
            <div className="absolute inset-0 pointer-events-none">
              <img
                src={previewUrl}
                alt=""
                className="absolute inset-[-12%] w-[124%] h-[124%] object-cover"
                style={{ filter: "blur(18px) saturate(1.2) hue-rotate(6deg) opacity(0.55) scale(1.02)" }}
                draggable={false}
              />
            </div>

            {/* Sharp image layer */}
            <img
              src={previewUrl}
              alt="Gimnasio escaneado"
              className="absolute inset-0 w-full h-full object-cover"
              draggable={false}
            />

            <div className="absolute inset-0 pointer-events-none bg-black/15 backdrop-blur-2xl" />

            {/* Laser line */}
            <motion.div
              className="absolute left-0 right-0 h-[2px] z-20"
              style={{
                background: "#007AFF",
                boxShadow: "0 0 16px rgba(0,122,255,0.9), 0 0 42px rgba(0,122,255,0.35)",
              }}
              animate={{ top: ["-5%", "105%"] }}
              transition={{ duration: laserDurationS, repeat: Infinity, ease: "linear" }}
            />

            {/* Bounding boxes pseudo-IA */}
            <div className="absolute inset-0 pointer-events-none z-30">
              {scanBoxes.map((b) => (
                <motion.div
                  key={b.id}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.02 }}
                  transition={{ duration: 0.3, ease: APPLE_EASE }}
                  style={{
                    position: "absolute",
                    left: `${b.leftPct}%`,
                    top: `${b.topPct}%`,
                    width: `${b.widthPct}%`,
                    height: `${b.heightPct}%`,
                    borderRadius: 10,
                    border: "1px solid rgba(0,122,255,0.75)",
                    boxShadow: "0 0 18px rgba(0,122,255,0.22)",
                    background: "rgba(0,122,255,0.06)",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: 8,
                      top: -18,
                      padding: "3px 8px",
                      borderRadius: 999,
                      background: "rgba(0,0,0,0.45)",
                      border: "1px solid rgba(255,255,255,0.10)",
                      color: "rgba(210,235,255,0.95)",
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.01em",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {b.label}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Scan feedback text */}
            <div className="absolute left-0 right-0 bottom-6 z-40 flex flex-col items-center px-6">
              <div className="w-full rounded-[24px] bg-white/5 border border-white/10 backdrop-blur-2xl px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: "rgba(0,122,255,0.75)" }}>
                  Escaneo Neural
                </div>
                <div className="mt-2 min-h-[22px] flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={scanMessageIndex}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.42, ease: APPLE_EASE }}
                      className="text-white/70 text-[14px] font-medium text-center leading-snug"
                    >
                      {scanMessages[scanMessageIndex]}
                    </motion.p>
                  </AnimatePresence>
                </div>
                {status ? (
                  <p className="mt-2 text-zinc-500/90 text-[12px] font-medium text-center leading-snug">
                    {status}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Shiny border */}
            <div className="absolute inset-0 pointer-events-none rounded-[48px] border border-white/10" />
          </motion.div>
        ) : (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.55, ease: APPLE_EASE }}
            className="relative w-full aspect-[4/5] bg-zinc-900/20 rounded-[48px] border border-zinc-800/60 flex items-center justify-center overflow-hidden shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)]"
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-blue-900/10 via-transparent to-white/5" />

            <div className="relative z-20 flex flex-col items-center gap-6 text-zinc-600">
              <div className="p-6 rounded-full bg-zinc-900/50 border border-zinc-800 backdrop-blur-md">
                <Sparkles className="w-10 h-10 text-blue-500/30" />
              </div>
              <div className="text-center px-8">
                <p className="text-[10px] uppercase tracking-[0.3em] font-black text-zinc-700">
                  Envíanos una foto de tu gimnasio de hotel
                </p>
                <p className="mt-2 text-[12px] text-zinc-500 leading-snug">
                  Asegúrate de que el equipamiento se vea con claridad.
                </p>
              </div>
            </div>

            <motion.div
              animate={{ top: ["-5%", "105%"] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
              className="absolute left-0 right-0 h-[3px] bg-gradient-to-r from-transparent via-blue-500 to-transparent shadow-[0_0_30px_rgba(59,130,246,0.9)] z-10"
            />
          </motion.div>
        )}
      </main>

      <footer className="w-full max-w-sm mx-auto space-y-4 pt-8 shrink-0 pb-[env(safe-area-inset-bottom,32px)]">
        <button
          disabled={isProcessing}
          onClick={() => {
            if (fileInputRef.current) {
              fileInputRef.current.capture = "environment";
              fileInputRef.current.click();
            }
          }}
          className={`w-full bg-white text-black font-black h-18 py-5 rounded-[24px] flex items-center justify-center gap-3 transition-all shadow-[0_20px_40px_rgba(255,255,255,0.15)] ${isProcessing ? "opacity-50 pointer-events-none" : ""}`}
          style={{ transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <Camera className="w-6 h-6" />
          <span className="text-lg">{isProcessing ? "Analizando..." : "Hacer Foto"}</span>
        </button>
        
        <motion.button
          disabled={isProcessing}
          onClick={() => {
            if (fileInputRef.current) {
              fileInputRef.current.removeAttribute("capture");
              fileInputRef.current.click();
            }
          }}
          whileTap={{ scale: 0.985 }}
          transition={APPLE_SPRING}
          className={`w-full bg-zinc-900/50 border border-zinc-800 text-zinc-400 h-16 rounded-[22px] flex items-center justify-center gap-3 active:bg-zinc-800 transition-all ${isProcessing ? "opacity-50 pointer-events-none" : ""}`}
          style={{ transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <ImageIcon className="w-5 h-5 opacity-60" />
          <span className="text-sm font-bold tracking-tight">Elegir de la Galería</span>
        </motion.button>
      </footer>

      {/* Hidden Hybrid Input */}
      <input
        type="file"
        id="gym-capture"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleCapture}
        className="hidden"
      />
    </div>
  );
}
