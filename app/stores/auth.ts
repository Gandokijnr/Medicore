import { defineStore } from "pinia";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSupabase } from "~/composables/useSupabase";

type UserRole = "admin" | "doctor" | "nurse" | "accountant";

type UserProfile = {
  id: string;
  tenant_id: string;
  full_name: string;
  email: string;
  role: UserRole;
};

type TenantProfile = {
  id: string;
  hospital_name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
};

type AuthState = {
  loading: boolean;
  userId: string | null;
  userEmail: string | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  tenant: TenantProfile | null;
  tenantLoading: boolean;
  tenantError: string | null;
};

export const useAuthStore = defineStore("auth", {
  state: (): AuthState => ({
    loading: false,
    userId: null,
    userEmail: null,
    profile: null,
    profileLoading: false,
    tenant: null,
    tenantLoading: false,
    tenantError: null,
  }),
  getters: {
    isAuthenticated: (s: AuthState) => Boolean(s.userId),
    role: (s: AuthState): UserRole | null =>
      s.profile ? s.profile.role : null,
    tenantId: (s: AuthState): string | null =>
      s.profile ? s.profile.tenant_id : null,
  },
  actions: {
    async init(supabaseClient?: SupabaseClient) {
      if (this.loading) return;
      this.loading = true;
      try {
        const supabase = supabaseClient ?? useSupabase();

        const { data } = await supabase.auth.getSession();
        this.userId = data.session?.user?.id ?? null;
        this.userEmail = data.session?.user?.email ?? null;

        if (import.meta.client) {
          supabase.auth.onAuthStateChange((_event, session) => {
            this.userId = session?.user?.id ?? null;
            this.userEmail = session?.user?.email ?? null;
            if (!session?.user?.id) {
              this.profile = null;
              this.tenant = null;
            }
          });
        }

        if (this.userId) {
          await this.fetchProfile(supabase);
        }
      } finally {
        this.loading = false;
      }
    },
    async fetchProfile(supabaseClient?: SupabaseClient) {
      if (!this.userId) {
        this.profile = null;
        this.tenant = null;
        this.tenantError = null;
        return;
      }

      if (this.profileLoading) return;
      this.profileLoading = true;
      try {
        const supabase = supabaseClient ?? useSupabase();
        const { data, error } = await supabase
          .from("users")
          .select("id, tenant_id, full_name, email, role")
          .eq("id", this.userId)
          .maybeSingle();

        if (error) throw error;
        this.profile = data
          ? (JSON.parse(JSON.stringify(data)) as UserProfile)
          : null;

        if (this.profile?.tenant_id) {
          await this.fetchTenant(supabase);
        } else {
          this.tenant = null;
          this.tenantError = null;
        }
      } finally {
        this.profileLoading = false;
      }
    },

    async fetchTenant(supabaseClient?: SupabaseClient) {
      const tenantId = this.profile?.tenant_id;
      if (!tenantId) {
        this.tenant = null;
        this.tenantError = null;
        return;
      }

      if (this.tenantLoading) return;
      this.tenantLoading = true;
      this.tenantError = null;
      try {
        const supabase = supabaseClient ?? useSupabase();
        const { data, error } = await supabase
          .from("tenants")
          .select("id, hospital_name, address, phone, email")
          .eq("id", tenantId)
          .maybeSingle();

        if (error) {
          this.tenant = null;
          this.tenantError = error.message;
          console.error("Failed to fetch tenant", error);
          return;
        }
        this.tenant = data
          ? (JSON.parse(JSON.stringify(data)) as TenantProfile)
          : null;
      } finally {
        this.tenantLoading = false;
      }
    },

    async signInWithPassword(
      email: string,
      password: string,
      supabaseClient?: SupabaseClient,
    ) {
      const supabase = supabaseClient ?? useSupabase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      this.userId = data.user?.id ?? null;
      this.userEmail = data.user?.email ?? null;
      await this.fetchProfile(supabase);
      return data;
    },

    async signUp(
      email: string,
      password: string,
      supabaseClient?: SupabaseClient,
    ) {
      const supabase = supabaseClient ?? useSupabase();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) throw error;
      this.userId = data.user?.id ?? null;
      this.userEmail = data.user?.email ?? null;
      return data;
    },

    async signOut(supabaseClient?: SupabaseClient) {
      const supabase = supabaseClient ?? useSupabase();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      this.userId = null;
      this.userEmail = null;
      this.profile = null;
      this.tenant = null;
      this.tenantError = null;
    },
  },
});
