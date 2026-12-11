/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          700: "#1E293B",
          800: "#152036",
          900: "#0F172A",
          950: "#070D1A",
        },
        electric: {
          500: "#3B82F6",
          600: "#2563EB",
          700: "#1D4ED8",
        },
        violetaccent: {
          500: "#8B5CF6",
          600: "#7C3AED",
          700: "#6D28D9",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
