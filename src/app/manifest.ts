import type { Metadata } from "next";

export default function manifest(): Metadata['manifest'] | any {
  return {
    name: "GymSuite Fitness",
    short_name: "GymSuite",
    description: "An iOS-native-quality fitness PWA.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    scope: "/",
    icons: [
      {
        src: "/gymsuite-logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: "/gymsuite-logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
  };
}
