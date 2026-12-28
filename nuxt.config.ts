// nuxt.config.ts
export default defineNuxtConfig({
  app: {
    head: {
      link: [
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
        { rel: "apple-touch-icon", sizes: "152x152", href: "/icons/apple-touch-icon-152.png" },
        { rel: "apple-touch-icon", sizes: "167x167", href: "/icons/apple-touch-icon-167.png" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      ],
    },
  },
  css: [
    "vue3-toastify/dist/index.css",
    "@mdi/font/css/materialdesignicons.min.css",
    "@/assets/css/theme.css",
    "@/assets/css/toasts.css",
  ],

  compatibilityDate: "2025-07-15",

  devtools: {
    enabled: true,
  },

  modules: [
    "@nuxtjs/tailwindcss",
    "@nuxtjs/color-mode",
    "@vite-pwa/nuxt",
    "nuxt-auth-utils",
    "vuetify-nuxt-module",
    "@nuxtjs/i18n",
  ],
  i18n: {
    defaultLocale: "en",

    locales: [
      {
        code: "en",
        name: "English",
        files: ["en.json", "vuetify-en.ts"],
      },
      {
        code: "it",
        name: "Italiano",
        files: ["it.json", "vuetify-it.ts"],
      },
    ],

    strategy: "no_prefix",
    langDir: "locales/",
  },

  imports: {
    exclude: ["useLayout"],
  },

  colorMode: {
    classSuffix: "",
  },

  vuetify: {
    vuetifyOptions: {
      icons: {
        defaultSet: "mdi",
      },
    },
    moduleOptions: {
      importComposables: false,
    },
  },
  nitro: {
    routeRules: {
      "/**": {
        headers: {
          "X-Frame-Options": "DENY",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
        },
      },
    },
  },
  pwa: {
    registerType: "autoUpdate",

    manifest: {
      name: "Best Ride",
      short_name: "Best Ride",
      description: "Track your power. Chase your records.",
      theme_color: "#22c55e",
      background_color: "#0b0f14",
      display: "standalone",
      orientation: "portrait",
      start_url: "/",
      lang: "it",
      icons: [
        {
          src: "/icons/launchericon-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "/icons/launchericon-512x512.png",
          sizes: "512x512",
          type: "image/png",
        },
        {
          src: "/icons/launchericon-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
      share_target: {
        action: "/share-upload",
        method: "POST",
        enctype: "multipart/form-data",
        params: {
          files: [
            {
              name: "file",
              accept: [
                ".fit",
                ".zip",
                "application/zip",
                "application/octet-stream",
                "application/x-zip-compressed",
                "application/x-zip",
                "multipart/x-zip",
                "application/fit",
                "application/vnd.ant.fit",
              ],
            },
          ],
        },
      },
    },

    workbox: {
      importScripts: ["/share-worker.js"],
      // SSR routes have no static index in the Workbox precache.
      navigateFallback: null,
      globPatterns: ["**/*.{js,css,html,png,svg,ico,woff,woff2}"],
      runtimeCaching: [
        {
          urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
          handler: "CacheFirst",
          options: {
            cacheName: "google-fonts-cache",
            expiration: {
              maxEntries: 10,
              maxAgeSeconds: 60 * 60 * 24 * 365, // 1 anno
            },
          },
        },
        {
          urlPattern: /^\/api\/.*/i,
          handler: "NetworkFirst",
          options: {
            cacheName: "api-cache",
            expiration: {
              maxEntries: 50,
              maxAgeSeconds: 60 * 5, // 5 minuti
            },
          },
        },
      ],
    },

    devOptions: {
      enabled: true,
      type: "classic",
    },
  },
});
