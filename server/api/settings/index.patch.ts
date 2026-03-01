import { z } from "zod";
import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

const bodySchema = z
  .object({
    hospital_name: z.string().min(2).optional(),
    email: z.string().email().optional().nullable(),
    phone: z.string().optional().nullable(),
    address: z.string().optional().nullable(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "No fields to update",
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
      statusMessage: "Only admins can update hospital settings",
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

  const updateData: Record<string, any> = {};

  if (parsed.data.hospital_name !== undefined) {
    updateData.hospital_name = parsed.data.hospital_name.trim();
  }

  if (parsed.data.email !== undefined) {
    updateData.email = parsed.data.email ? parsed.data.email.trim() : null;
  }

  if (parsed.data.phone !== undefined) {
    updateData.phone = parsed.data.phone ? parsed.data.phone.trim() : null;
  }

  if (parsed.data.address !== undefined) {
    updateData.address = parsed.data.address ? parsed.data.address.trim() : null;
  }

  const { data: updated, error: updateError } = await supabase
    .from("tenants")
    .update(updateData)
    .eq("id", userProfile.tenant_id)
    .select("id, hospital_name, email, phone, address")
    .single();

  if (updateError) {
    throw createError({
      statusCode: 500,
      statusMessage: updateError.message,
    });
  }

  return updated;
});
