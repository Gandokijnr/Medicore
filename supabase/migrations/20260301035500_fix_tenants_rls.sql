-- RLS policy and permissions for tenants table
-- This ensures authenticated users can read their own tenant (hospital) data

-- Enable RLS on tenants table (if not already enabled)
alter table if exists public.tenants enable row level security;

-- Drop existing policy if any and recreate
DROP POLICY IF EXISTS tenants_same_tenant_select ON public.tenants;

-- Create policy: authenticated users can only see their own tenant
CREATE POLICY tenants_same_tenant_select
ON public.tenants FOR SELECT
TO authenticated
USING (id = public.current_user_tenant_id());

-- Grant SELECT permission on tenants table to authenticated users
GRANT SELECT ON TABLE public.tenants TO authenticated;

-- Also ensure the helper functions are accessible
GRANT EXECUTE ON FUNCTION public.current_user_tenant_id() TO authenticated;
