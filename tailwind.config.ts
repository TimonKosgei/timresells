import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        void: "#0D0E1B",
        surface: "#171A30",
        blaze: "#FF4D00",
        arcade: "#FF2A85",
        mint: "#00F5A0",
        pixel: "#00D9FF",
        ink: "#F8F9FF",
        muted: "#9BA3C7",
      },
      fontFamily: {
        display: ["var(--font-pixel)"],
        sans: ["var(--font-body)"],
      },
      boxShadow: {
        arcade: "4px 4px 0px #000",
        blaze: "4px 4px 0px #9c2f00",
      },
    },
  },
  plugins: [],
};

export default config;
