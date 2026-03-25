import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "GymSuite Fitness",
  description: "An elite iOS-native fitness companion PWA.",
  icons: {
    icon: "/gymsuite-logo.png",
    shortcut: "/gymsuite-logo.png",
    apple: "/gymsuite-logo.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "GymSuite",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F2F2F7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased h-[100dvh] overflow-hidden select-none bg-black text-white`}>
        <AppShell>
          {/* Safe Areas como arquitectura raíz (responsive y sin layout spacers) */}
          <div
            className="flex flex-col h-full w-full"
            style={{
              paddingTop: "env(safe-area-inset-top,44px)",
              paddingBottom: "env(safe-area-inset-bottom,20px)",
            }}
          >
            <main className="flex-1 px-6 sm:px-8 overflow-hidden relative z-0 flex flex-col w-full">
              {children}
            </main>
          </div>
        </AppShell>
      </body>
    </html>
  );
}
