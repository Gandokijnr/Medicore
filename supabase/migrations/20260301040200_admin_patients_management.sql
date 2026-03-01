-- Admin full management rights on patients table
-- Admin can delete patients (in addition to existing insert/update permissions)

-- Drop existing policy if any and recreate
DROP POLICY IF EXISTS patients_admin_delete ON public.patients;

-- Create policy: admin can delete patients in their tenant
CREATE POLICY patients_admin_delete
ON public.patients FOR DELETE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- Also ensure admin has explicit ALL rights (covers any edge cases)
DROP POLICY IF EXISTS patients_admin_all ON public.patients;

CREATE POLICY patients_admin_all
ON public.patients FOR ALL
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
)
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- Grant all permissions on patients table
GRANT ALL ON TABLE public.patients TO authenticated;
