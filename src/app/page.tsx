import { redirect } from "next/navigation";
import LandingContent from "@/components/layout/LandingContent";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginDefaultPathForServer } from "@/lib/auth/postLoginRedirect";

export default async function RootPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.user) {
    const target = await resolvePostLoginDefaultPathForServer(session.user.id);
    redirect(target);
  }

  return (
    <div className="h-[100dvh] w-full bg-black flex flex-col overflow-hidden relative select-none pt-[env(safe-area-inset-top,20px)] pb-[env(safe-area-inset-bottom,20px)]">
      <LandingContent />
    </div>
  );
}
