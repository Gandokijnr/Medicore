-- Doctor can insert payments in their tenant
-- Doctors can record payments but cannot update/delete them

DROP POLICY IF EXISTS payments_doctor_insert ON public.payments;

CREATE POLICY payments_doctor_insert
ON public.payments FOR INSERT
TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'doctor'
);

-- Grant permissions
GRANT INSERT ON TABLE public.payments TO authenticated;
