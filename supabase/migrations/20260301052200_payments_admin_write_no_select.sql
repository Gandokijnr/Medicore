-- Payments RLS: admin can write (insert/update/delete) but cannot select

-- 1) Replace SELECT policy to exclude admins
DROP POLICY IF EXISTS payments_same_tenant_select ON public.payments;

CREATE POLICY payments_same_tenant_select
ON public.payments FOR SELECT
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() <> 'admin'
);

-- 2) Admin can INSERT in their tenant
DROP POLICY IF EXISTS payments_admin_insert ON public.payments;
CREATE POLICY payments_admin_insert
ON public.payments FOR INSERT
TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- 3) Admin can UPDATE in their tenant
DROP POLICY IF EXISTS payments_admin_update ON public.payments;
CREATE POLICY payments_admin_update
ON public.payments FOR UPDATE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
)
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- 4) Admin can DELETE in their tenant
DROP POLICY IF EXISTS payments_admin_delete ON public.payments;
CREATE POLICY payments_admin_delete
ON public.payments FOR DELETE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- Ensure authenticated has table privileges (RLS still applies)
GRANT ALL ON TABLE public.payments TO authenticated;
