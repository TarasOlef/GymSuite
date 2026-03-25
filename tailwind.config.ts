import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#000000",
        surface: "#0A0A0B",
        "apple-blue": "#007AFF",
        secondary: "#8E8E93",
        "ios-system": "var(--ios-system)",
      },
      borderRadius: {
        cupertino: "24px",
        "cupertino-sm": "12px",
      },
      borderWidth: {
        '10': '10px',
      },
      borderColor: {
        'white-10': 'rgba(255, 255, 255, 0.1)',
        'white-5': 'rgba(255, 255, 255, 0.05)',
      },
      transitionTimingFunction: {
        "apple-ease": "cubic-bezier(0.23, 1, 0.32, 1)",
        "ios-bezier": "cubic-bezier(0.32, 0.72, 0, 1)",
      },
      spacing: {
        "safe-top": "env(safe-area-inset-top)",
        "safe-bottom": "env(safe-area-inset-bottom)",
        "safe-left": "env(safe-area-inset-left)",
        "safe-right": "env(safe-area-inset-right)",
      },
    },
  },
  plugins: [],
};
export default config;
