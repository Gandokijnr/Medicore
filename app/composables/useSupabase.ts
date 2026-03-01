import { useNuxtApp } from "#app";

export function useSupabase() {
  const nuxtApp = useNuxtApp();
  return nuxtApp.$supabase;
}
