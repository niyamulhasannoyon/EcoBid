import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-jakarta)",
          "var(--font-bengali)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        mono: ["var(--font-ibm-plex-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        ledger: {
          canvas: "var(--bg-canvas)",
          surface: "var(--bg-surface)",
          recessed: "var(--bg-recessed)",
          border: "var(--border-hairline)",
          ink: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
          forest: "var(--accent-primary)",
          forestHover: "var(--accent-primary-hover)",
          forestInk: "var(--accent-primary-fg)",
          ochre: "var(--accent-ochre)",
          crimson: "var(--accent-danger)",
        },
      },
      boxShadow: {
        ledger: "var(--surface-shadow)",
      },
    },
  },
  plugins: [],
};

export default config;
