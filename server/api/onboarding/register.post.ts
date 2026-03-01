import { z } from "zod";
import { getSupabaseAdmin } from "~~/server/utils/supabaseAdmin";
import { createTenantSubscription } from "~~/server/utils/subscriptionService";

type UserRole = "admin" | "doctor" | "nurse" | "accountant";

const bodySchema = z.object({
  hospital_name: z.string().min(2),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email(),
  password: z.string().min(8),
  full_name: z.string().min(2),
  is_early_adopter: z.boolean().optional().default(false),
  onboarding_key: z.string().optional().nullable(),
});

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();

  const raw = await readBody(event);
  const parsed = bodySchema.safeParse(raw);

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid request body",
    });
  }

  const requiredInviteKey = config.onboardingInviteKey;
  if (requiredInviteKey) {
    const headerKey = getHeader(event, "x-onboarding-key");
    const providedKey = headerKey || parsed.data.onboarding_key || undefined;
    if (!providedKey || providedKey !== requiredInviteKey) {
      throw createError({
        statusCode: 404,
        statusMessage: "Not found",
      });
    }
  }

  const {
    hospital_name,
    address,
    phone,
    email,
    password,
    full_name,
    is_early_adopter,
  } = parsed.data;

  const supabase = getSupabaseAdmin();

  const { data: existing, error: existingError } = await supabase
    .from("users")
    .select("id")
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
      statusMessage: "User already exists",
    });
  }

  const { data: tenantData, error: tenantError } = await supabase
    .from("tenants")
    .insert({
      hospital_name,
      address: address ?? null,
      phone: phone ?? null,
      email,
    })
    .select("id")
    .single();

  if (tenantError) {
    throw createError({ statusCode: 500, statusMessage: tenantError.message });
  }

  const tenant_id = tenantData.id as string;

  const { data: createdUser, error: createUserError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (createUserError) {
    await supabase.from("tenants").delete().eq("id", tenant_id);
    throw createError({
      statusCode: 500,
      statusMessage: createUserError.message,
    });
  }

  const authUserId = createdUser.user?.id;

  if (!authUserId) {
    await supabase.from("tenants").delete().eq("id", tenant_id);
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to create auth user",
    });
  }

  const role: UserRole = "admin";

  const { error: profileError } = await supabase.from("users").insert({
    id: authUserId,
    tenant_id,
    full_name,
    email,
    role,
    phone: phone ?? null,
  });

  if (profileError) {
    await supabase.auth.admin.deleteUser(authUserId);
    await supabase.from("tenants").delete().eq("id", tenant_id);
    throw createError({ statusCode: 500, statusMessage: profileError.message });
  }

  // Create subscription for the tenant (with early adopter pricing if applicable)
  try {
    await createTenantSubscription(tenant_id, is_early_adopter);
  } catch (subError: any) {
    // Rollback on subscription creation failure
    await supabase.auth.admin.deleteUser(authUserId);
    await supabase.from("tenants").delete().eq("id", tenant_id);
    throw createError({
      statusCode: 500,
      statusMessage: subError.message || "Failed to create subscription",
    });
  }

  return {
    tenant_id,
    user_id: authUserId,
    subscription_created: true,
    is_early_adopter,
  };
});
