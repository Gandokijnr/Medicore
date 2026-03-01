-- Accountant full management rights on payments table
-- Accountant can delete payments (in addition to existing insert/update permissions)

-- Drop existing policy if any and recreate
DROP POLICY IF EXISTS payments_accountant_delete ON public.payments;

-- Create policy: accountant can delete payments in their tenant
CREATE POLICY payments_accountant_delete
ON public.payments FOR DELETE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'accountant'
);

-- Also ensure accountant has explicit ALL rights (covers any edge cases)
DROP POLICY IF EXISTS payments_accountant_all ON public.payments;

CREATE POLICY payments_accountant_all
ON public.payments FOR ALL
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'accountant'
)
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'accountant'
);

-- Grant all permissions on payments table
GRANT ALL ON TABLE public.payments TO authenticated;
