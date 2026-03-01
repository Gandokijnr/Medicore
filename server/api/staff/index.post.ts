import { z } from "zod";
import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";
import { getSupabaseAdmin } from "~~/server/utils/supabaseAdmin";

type UserRole = "admin" | "doctor" | "nurse" | "accountant";

const bodySchema = z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["admin", "doctor", "nurse", "accountant"]),
  phone: z.string().optional().nullable(),
});

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const supabaseUrl = config.public.supabaseUrl;
  const supabaseAnonKey = config.public.supabaseAnonKey;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw createError({
      statusCode: 500,
      statusMessage: "Missing Supabase runtime config",
    });
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        const cookies = parseCookies(event);
        return Object.entries(cookies).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(cookies) {
        for (const cookie of cookies) {
          setCookie(event, cookie.name, cookie.value, cookie.options);
        }
      },
    },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const { data: userProfile, error: profileError } = await supabase
    .from("users")
    .select("tenant_id, role")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !userProfile?.tenant_id) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  if (userProfile.role !== "admin") {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admins can invite staff",
    });
  }

  const raw = await readBody(event);
  const parsed = bodySchema.safeParse(raw);

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid request body",
    });
  }

  const { full_name, email, password, role, phone } = parsed.data as {
    full_name: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string | null;
  };

  const admin = getSupabaseAdmin();

  const { data: existing, error: existingError } = await admin
    .from("users")
    .select("id")
    .eq("tenant_id", userProfile.tenant_id)
    .eq("email", email)
    .maybeSingle();

  if (existingError) {
    throw createError({
      statusCode: 500,
      statusMessage: existingError.message,
    });
  }

  if (existing) {
    throw createError({
      statusCode: 409,
      statusMessage: "User already exists in this tenant",
    });
  }

  const { data: createdUser, error: createUserError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        tenant_id: userProfile.tenant_id,
        role,
        full_name,
      },
    });

  if (createUserError) {
    throw createError({
      statusCode: 500,
      statusMessage: createUserError.message,
    });
  }

  const createdUserId = createdUser.user?.id;

  if (!createdUserId) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to create auth user",
    });
  }

  const { data: createdProfile, error: profileInsertError } = await admin
    .from("users")
    .insert({
      id: createdUserId,
      tenant_id: userProfile.tenant_id,
      full_name,
      email,
      role,
      phone: phone ?? null,
    })
    .select("id, tenant_id, full_name, email, role, phone")
    .single();

  if (profileInsertError) {
    await admin.auth.admin.deleteUser(createdUserId);
    throw createError({
      statusCode: 500,
      statusMessage: profileInsertError.message,
    });
  }

  return createdProfile;
});
