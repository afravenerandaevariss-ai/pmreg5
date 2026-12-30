-- Jalankan di Supabase SQL Editor SETELAH versi baru situs ter-deploy dan login sudah dites.
-- Versi lama situs (termasuk devpmreg5) tidak bisa login lagi setelah ini.

BEGIN;

ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_users' LOOP
    EXECUTE format('DROP POLICY %I ON public.app_users', p.policyname);
  END LOOP;
END $$;

REVOKE ALL ON public.app_users FROM PUBLIC, anon, authenticated;

COMMIT;

-- Hapus kredensial gateway yang pernah tersimpan di wa_config.
UPDATE public.hierarchy_data
SET data = data - 'gowaPass' - 'gowaUser' - 'gowaUrl' - 'apiToken'
WHERE id = 12;

-- Hasil harus kosong.
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'app_users' AND grantee IN ('anon', 'authenticated');
