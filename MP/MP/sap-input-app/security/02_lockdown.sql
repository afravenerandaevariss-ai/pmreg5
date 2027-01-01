-- ============================================================================
-- TAHAP 2 — Tutup akses publik ke tabel
-- Jalankan SETELAH frontend baru aktif DAN Anda sudah login serta mengganti
-- sandi satu akun DEV lewat frontend baru. Tanpa itu skrip ini membatalkan
-- dirinya sendiri, supaya tidak ada yang terkunci di luar.
--
-- PERMANEN: kolom password (teks asli) dihapus. Login tetap jalan lewat hash.
-- ============================================================================
begin;

do $$
begin
  if not exists (select 1 from public.app_users
                  where upper(role) = 'DEV' and password_changed_at is not null) then
    raise exception 'DIBATALKAN: login dulu di frontend baru dengan akun DEV dan ganti sandinya.';
  end if;
end $$;

-- ── Password teks asli dibuang ─────────────────────────────────────────────
drop trigger if exists app_sync_password_hash on public.app_users;
drop function if exists public.app_sync_password_hash();
alter table public.app_users drop column if exists password;

-- ── Hapus seluruh kebijakan lama ("Allow public ...") dan nyalakan RLS ─────
do $$
declare t text; p record;
begin
  foreach t in array array['app_users', 'master_equipment', 'daily_logs', 'hierarchy_data',
      'ba_edits', 'ba_unit_edits', 'pdf_uploads', 'parsed_excel', 'excel_chunks'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Akun hanya bisa diakses lewat RPC app_*; excel_chunks tidak dipakai aplikasi.
revoke all on public.app_users from anon, authenticated;

-- ── Tabel data: baca = sudah login; tulis = sudah login dan bukan TRIAL ────
do $$
declare t text;
begin
  foreach t in array array['daily_logs', 'ba_edits', 'ba_unit_edits', 'pdf_uploads', 'parsed_excel'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('create policy app_read on public.%I for select to anon, authenticated
                    using ((select public.app_role()) is not null)', t);
    execute format('create policy app_write on public.%I for all to anon, authenticated
                    using ((select public.app_role()) <> ''TRIAL'')
                    with check ((select public.app_role()) <> ''TRIAL'')', t);
  end loop;
end $$;

-- Master equipment: pengguna biasa hanya memperbarui; tambah/hapus = ADMIN/DEV.
create policy app_read on public.master_equipment for select to anon, authenticated
  using ((select public.app_role()) is not null);
create policy app_update on public.master_equipment for update to anon, authenticated
  using ((select public.app_role()) <> 'TRIAL') with check ((select public.app_role()) <> 'TRIAL');
create policy app_insert on public.master_equipment for insert to anon, authenticated
  with check ((select public.app_role()) in ('ADMIN', 'DEV'));
create policy app_delete on public.master_equipment for delete to anon, authenticated
  using ((select public.app_role()) in ('ADMIN', 'DEV'));

-- hierarchy_data: id 12 (wa_config) memuat kredensial gateway WhatsApp.
create policy app_read on public.hierarchy_data for select to anon, authenticated
  using ((select public.app_role()) in ('ADMIN', 'DEV')
         or ((select public.app_role()) is not null and id <> 12));
create policy app_insert on public.hierarchy_data for insert to anon, authenticated
  with check ((select public.app_role()) in ('ADMIN', 'DEV')
              or ((select public.app_role()) <> 'TRIAL' and id <> 12));
create policy app_update on public.hierarchy_data for update to anon, authenticated
  using ((select public.app_role()) in ('ADMIN', 'DEV')
         or ((select public.app_role()) <> 'TRIAL' and id <> 12))
  with check ((select public.app_role()) in ('ADMIN', 'DEV')
              or ((select public.app_role()) <> 'TRIAL' and id <> 12));
create policy app_delete on public.hierarchy_data for delete to anon, authenticated
  using ((select public.app_role()) in ('ADMIN', 'DEV'));

commit;

-- ── Bucket excel_uploads: hanya pengguna login yang bukan TRIAL ────────────
do $$
begin
  if to_regclass('storage.objects') is null then return; end if;
  drop policy if exists "Allow public uploads" on storage.objects;
  drop policy if exists "Allow public select"  on storage.objects;
  drop policy if exists "Allow public delete"  on storage.objects;
  drop policy if exists app_excel_uploads      on storage.objects;
  create policy app_excel_uploads on storage.objects for all to anon, authenticated
    using (bucket_id = 'excel_uploads' and (select public.app_role()) <> 'TRIAL')
    with check (bucket_id = 'excel_uploads' and (select public.app_role()) <> 'TRIAL');
exception when insufficient_privilege then
  raise warning 'Kebijakan Storage belum diubah (%). Atur manual di Storage > Policies.', sqlerrm;
end $$;

-- ── PERIKSA HASILNYA ───────────────────────────────────────────────────────
-- Daftar di bawah harus kosong. Tabel atau view yang muncul di sini masih bisa
-- dibaca publik.
select c.relname as masih_terbuka,
       case c.relkind when 'r' then 'tabel tanpa RLS' else 'view (melewati RLS)' end as alasan
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and ((c.relkind = 'r' and not c.relrowsecurity) or c.relkind in ('v', 'm'))
   and has_table_privilege('anon', c.oid, 'select')
union all
select tablename, 'kebijakan lama: ' || policyname
  from pg_policies
 where schemaname = 'public' and policyname not like 'app\_%';
