-- Patient treatment files storage
-- This migration adds support for file uploads linked to patients

-- Create table for patient files metadata
CREATE TABLE IF NOT EXISTS public.patient_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  medical_record_id UUID REFERENCES public.medical_records(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  storage_path TEXT NOT NULL,
  description TEXT,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS patient_files_tenant_id_idx ON public.patient_files(tenant_id);
CREATE INDEX IF NOT EXISTS patient_files_patient_id_idx ON public.patient_files(patient_id);
CREATE INDEX IF NOT EXISTS patient_files_medical_record_id_idx ON public.patient_files(medical_record_id);

-- Enable RLS
ALTER TABLE public.patient_files ENABLE ROW LEVEL SECURITY;

-- Select policy (same tenant)
DROP POLICY IF EXISTS patient_files_same_tenant_select ON public.patient_files;
CREATE POLICY patient_files_same_tenant_select
ON public.patient_files FOR SELECT
TO authenticated
USING (tenant_id = public.current_user_tenant_id());

-- Insert policy (admin and doctor)
DROP POLICY IF EXISTS patient_files_medical_write ON public.patient_files;
CREATE POLICY patient_files_medical_write
ON public.patient_files FOR INSERT
TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() IN ('admin', 'doctor')
);

-- Delete policy (admin only)
DROP POLICY IF EXISTS patient_files_admin_delete ON public.patient_files;
CREATE POLICY patient_files_admin_delete
ON public.patient_files FOR DELETE
TO authenticated
USING (
  tenant_id = public.current_user_tenant_id()
  AND public.current_user_role() = 'admin'
);

-- Grant permissions
GRANT ALL ON TABLE public.patient_files TO authenticated;

-- Note: Supabase Storage bucket "patient-files" should be created via Supabase Dashboard or CLI
-- Storage RLS policies should also be configured there
