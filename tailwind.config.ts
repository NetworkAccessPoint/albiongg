import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Soot-black stone with a warm undertone (page and panel surfaces).
        obsidian: {
          950: "#0a0807",
          900: "#13100d",
          800: "#1d1814",
          700: "#342a20",
          600: "#54432f",
        },
        // Antique gold (primary accent, borders, highlights).
        amberforge: {
          300: "#f6dc9c",
          400: "#e9c26b",
          500: "#d39b34",
          600: "#9c6a1c",
        },
        // Blood red (warnings, hard difficulty).
        crimson: {
          400: "#ee6a5b",
          500: "#c43d30",
        },
        // Verdigris green (positive, confirm).
        jade: {
          400: "#7fd7a0",
          500: "#3fa56b",
        },
        // Parchment neutrals replace the default cold slate text scale.
        slate: {
          50: "#f8f1e3",
          100: "#efe6d4",
          200: "#ddd1bb",
          300: "#c2b59e",
          400: "#9c8f7b",
          500: "#766b5c",
          600: "#574e43",
          700: "#3d362e",
          800: "#28231e",
          900: "#181512",
        },
      },
      borderRadius: {
        // Cut-stone corners instead of soft app-style rounding.
        md: "3px",
        lg: "4px",
        xl: "5px",
        "2xl": "6px",
      },
      fontFamily: {
        sans: [
          "Pretendard Variable",
          "Pretendard",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        display: ["Cinzel", "Noto Serif KR", "Georgia", "serif"],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
