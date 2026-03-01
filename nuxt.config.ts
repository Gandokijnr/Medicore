// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  srcDir: "app/",
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxtjs/tailwindcss", "@nuxtjs/color-mode", "@pinia/nuxt"],
  css: ["~/assets/css/main.css"],
  runtimeConfig: {
    supabaseUrl:
      process.env.SUPABASE_URL ?? process.env.NUXT_PUBLIC_SUPABASE_URL,
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    onboardingInviteKey: process.env.ONBOARDING_INVITE_KEY,
    paystackSecretKey: process.env.PAYSTACK_SECRET_KEY,
    paystackWebhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET,
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY,
      paystackPublicKey: process.env.NUXT_PUBLIC_PAYSTACK_PUBLIC_KEY,
    },
  },
  routeRules: {
    "/staff": { redirect: "/doctors" },
    "/medical-records": { redirect: "/patients/records" },
  },
  colorMode: {
    classSuffix: "",
    preference: "system",
    fallback: "light",
  },
  devServer: {
    port: 8080,
  },
});
