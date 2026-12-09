import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// Served from GitHub Pages at https://<user>.github.io/English-app/
const BASE = "/English-app/";
const BUILD_ID = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");

export default defineConfig({
  base: BASE,
  define: {
    "import.meta.env.VITE_BUILD_ID": JSON.stringify(BUILD_ID),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeManifestIcons: false, // the globPatterns below already list what's stored
      manifest: {
        id: BASE,
        name: "覚えろ Andy",
        short_name: "覚えろ Andy",
        description: "Andy's English words: save them, play with them, keep them.",
        lang: "ja",
        start_url: BASE,
        scope: BASE,
        display: "standalone",
        orientation: "portrait",
        background_color: "#0b1512",
        theme_color: "#0b1512",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // App shell, word index and built-in lists are stored on install.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}", "data/index.json", "data/lists.json", "data/list-*.json"],
        globIgnores: ["icons/icon-512.png", "icons/icon-maskable-512.png"], // only used when installing
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Full dictionary entries: kept for offline use, refreshed in the background.
            urlPattern: ({ url }) => url.pathname.startsWith(`${BASE}data/dict/`),
            handler: "StaleWhileRevalidate",
            options: { cacheName: "dict", expiration: { maxEntries: 40 } },
          },
        ],
      },
    }),
  ],
});
