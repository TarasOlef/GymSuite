import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * Surgical Fix for Supabase Server (Next.js 16 Standard)
 */
export async function createClient() {
  const cookieStore = await cookies() // Obligatorio await en Next.js 16
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {}
        },
      },
    }
  )
}

export async function requireUser() {
  const supabase = await createClient()
  // Optimización: `getSession()` evita validaciones extra y suele ser más rápido en SSR.
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession()

  const user = session?.user
  if (error || !user) {
    // Fallback robusto (por si `getSession` falla o no hay tokens).
    const res = await supabase.auth.getUser()
    if (res.error || !res.data.user) throw new Error('Unauthorized')
    return res.data.user
  }

  return user
}

// Export "Dummy" para evitar errores de Turbopack en Dashboard/API
export async function requireCredits() {
  return await requireUser()
}
