import { defineNuxtPlugin, useRuntimeConfig } from "#app";
import { createBrowserClient, createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig();

  const supabaseUrl = config.public.supabaseUrl;
  const supabaseAnonKey = config.public.supabaseAnonKey;

  if (!supabaseUrl) {
    throw new Error("Missing runtimeConfig.public.supabaseUrl");
  }

  if (!supabaseAnonKey) {
    throw new Error("Missing runtimeConfig.public.supabaseAnonKey");
  }

  const supabase = import.meta.server
    ? createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            const event = nuxtApp.ssrContext?.event;
            if (!event) return [];
            const cookies = parseCookies(event);
            return Object.entries(cookies).map(([name, value]) => ({
              name,
              value,
            }));
          },
          setAll(
            cookies: Array<{ name: string; value: string; options?: any }>,
          ) {
            const event = nuxtApp.ssrContext?.event;
            if (!event) return;
            for (const cookie of cookies) {
              setCookie(event, cookie.name, cookie.value, cookie.options);
            }
          },
        },
      })
    : createBrowserClient(supabaseUrl, supabaseAnonKey);

  return {
    provide: {
      supabase,
    },
  };
});
