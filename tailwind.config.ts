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
        background: "var(--background)",
        foreground: "var(--foreground)",
        pink: {
          bg: "#fff0f5",
          "bg-dark": "#fce4ec",
          accent: "#d4548a",
          secondary: "#f4a0c0",
          border: "#f5d5e0",
        },
        plum: {
          DEFAULT: "#4a3040",
          muted: "#b8899a",
        },
        success: "#a8d8b9",
      },
    },
  },
  plugins: [],
};
export default config;
