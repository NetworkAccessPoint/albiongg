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
        obsidian: {
          950: "#090b10",
          900: "#0f131c",
          800: "#171d2a",
          700: "#222b3e",
          600: "#323f59",
        },
        amberforge: {
          400: "#f5b041",
          500: "#e69a28",
          600: "#c87d14",
        },
        crimson: {
          400: "#f06565",
          500: "#d94343",
        },
        jade: {
          400: "#4ade80",
          500: "#22c55e",
        },
      },
      fontFamily: {
        sans: [
          "Pretendard",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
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
