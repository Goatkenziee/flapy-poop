import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#faf5ef",
          100: "#f0e6d3",
          200: "#e0cba6",
          300: "#d0af78",
          400: "#c09450",
          500: "#a67c3e",
          600: "#856432",
          700: "#644c26",
          800: "#43341a",
          900: "#221b0d",
        },
      },
      fontFamily: {
        display: ["'Press Start 2P'", "monospace"],
        mono: ["'Press Start 2P'", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
