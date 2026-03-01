-- Admin full management rights on bills table
-- Admin can delete bills (in addition to existing insert/update permissions)

-- Drop existing policy if any and recreate
DROP POLICY IF EXISTS bills_admin_delete ON public.bills;

-- Create policy: admin can delete bills in their tenant
CREATE POLICY bills_admin_delete
ON public.bills FOR DELETE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- Also ensure admin has explicit ALL rights (covers any edge cases)
DROP POLICY IF EXISTS bills_admin_all ON public.bills;

CREATE POLICY bills_admin_all
ON public.bills FOR ALL
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
)
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- Grant all permissions on bills table
GRANT ALL ON TABLE public.bills TO authenticated;
