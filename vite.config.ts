import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const siteUrl = (process.env.VITE_SITE_URL || "https://sellerking.free.je").trim().replace(/\/+$/, "");

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "sellerking-html-canonical",
      transformIndexHtml(html) {
        return html.replace(/https:\/\/sellerking\.free\.je/g, siteUrl);
      },
    },
  ],
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-pdf": ["pdf-lib", "pdfjs-dist"],
          "vendor-xlsx": ["xlsx", "jszip", "qrcode"],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
