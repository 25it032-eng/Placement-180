
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#172554",
        violet: "#1e3a8a",
        lavender: "#dbeafe",
        navy: "#172554",
        teal: "#0d9488",
      },
      boxShadow: {
        soft: "0 12px 35px rgba(23, 37, 84, .08)",
      },
    },
  },
  plugins: [],
};

export default config;
