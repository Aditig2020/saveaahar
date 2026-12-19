/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const isTest = Boolean(process.env.VITEST);
const isPreview = process.env.VITE_PREVIEW === "1";

export default defineConfig({
  plugins: [
    react(),
    !isTest &&
      VitePWA({
        // A static preview gets no service worker; registerSW() becomes a no-op.
        disable: isPreview,
        registerType: "autoUpdate",
        includeAssets: ["favicon.svg", "apple-touch-icon.png"],
        manifest: {
          name: "SaveAahar",
          short_name: "SaveAahar",
          description: "Share extra food with people who need it. Donors post, volunteers and NGOs pick up and deliver.",
          lang: "en",
          start_url: "/",
          scope: "/",
          display: "standalone",
          orientation: "portrait",
          background_color: "#F1EFE9",
          theme_color: "#0F1311",
          categories: ["food", "social", "lifestyle"],
          icons: [
            { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
            { src: "/pwa-512.png", sizes: "512x512", type: "image/png" },
            { src: "/pwa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
        },
        workbox: {
          // Offline app shell: every navigation falls back to index.html, API and uploads always go to the network.
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
          // Fonts are cached as pages use them rather than all up front (13 faces, most pages need 3 or 4).
          globPatterns: ["**/*.{js,css,html,svg,png}"],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith("/assets/") && url.pathname.endsWith(".woff2"),
              handler: "CacheFirst",
              options: { cacheName: "saveaahar-fonts", expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 3600 } },
            },
            {
              urlPattern: ({ url }) => url.pathname.startsWith("/uploads/"),
              handler: "StaleWhileRevalidate",
              options: { cacheName: "saveaahar-photos", expiration: { maxEntries: 80, maxAgeSeconds: 7 * 24 * 3600 } },
            },
          ],
        },
      }),
  ],
  server: {
    proxy: {
      "/api": "http://localhost:8080",
      "/uploads": "http://localhost:8080",
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true,
  },
});
