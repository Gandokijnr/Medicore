-- Fix payments RLS policies - comprehensive cleanup and recreation
-- This drops all existing policies and recreates clean ones

-- Drop all existing payments policies
DROP POLICY IF EXISTS payments_same_tenant_select ON public.payments;
DROP POLICY IF EXISTS payments_finance_write ON public.payments;
DROP POLICY IF EXISTS payments_finance_update ON public.payments;
DROP POLICY IF EXISTS payments_admin_insert ON public.payments;
DROP POLICY IF EXISTS payments_admin_update ON public.payments;
DROP POLICY IF EXISTS payments_admin_delete ON public.payments;
DROP POLICY IF EXISTS payments_accountant_delete ON public.payments;
DROP POLICY IF EXISTS payments_accountant_all ON public.payments;
DROP POLICY IF EXISTS payments_doctor_insert ON public.payments;

-- 1) SELECT policy: all authenticated users in same tenant can view
CREATE POLICY payments_select
ON public.payments FOR SELECT
TO authenticated
USING (tenant_id = public.current_user_tenant_id());

-- 2) INSERT policy: admin, accountant, and doctor can insert
CREATE POLICY payments_insert
ON public.payments FOR INSERT
TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() IN ('admin', 'accountant', 'doctor')
);

-- 3) UPDATE policy: only admin and accountant can update
CREATE POLICY payments_update
ON public.payments FOR UPDATE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() IN ('admin', 'accountant')
)
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() IN ('admin', 'accountant')
);

-- 4) DELETE policy: only admin and accountant can delete
CREATE POLICY payments_delete
ON public.payments FOR DELETE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() IN ('admin', 'accountant')
);

-- Ensure authenticated has proper table privileges
GRANT ALL ON TABLE public.payments TO authenticated;
