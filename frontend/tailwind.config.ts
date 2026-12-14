import type { Config } from "tailwindcss";

/* PropIntel brand system.
   ink   = deep navy for text & primary surfaces (trust, finance)
   brand = teal-green (growth, "value") used sparingly for actions
   paper = warm off-white app background
   Chart series colours live in src/lib/chartColors.ts (validated palette). */
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#06121F", 900: "#0B1F33", 800: "#16304A", 700: "#284660", 500: "#5B6B7B", 400: "#8795A3", 300: "#B6C0CA" },
        brand: { 50: "#E8F5F2", 100: "#CDEBE4", 500: "#14967F", 600: "#0E7C6B", 700: "#0A6457", 800: "#084D43" },
        paper: { DEFAULT: "#F6F5F1", 2: "#EFEDE7" },
        line: "#E3E1DA",
        warn: { 50: "#FFF6E5", 600: "#B7791F", 800: "#7A4B00" },
        bad: { 50: "#FDECEC", 600: "#C53030" },
        good: { 50: "#E9F6EC", 600: "#2F855A" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(11,31,51,0.04), 0 1px 1px rgba(11,31,51,0.03)",
        lift: "0 10px 30px -12px rgba(11,31,51,0.25)",
      },
      borderRadius: { xl: "14px" },
    },
  },
  plugins: [],
} satisfies Config;
