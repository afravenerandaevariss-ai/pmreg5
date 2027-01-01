-- ============================================================================
-- TAHAP 1 — Login di sisi server (AMAN dijalankan saat aplikasi lama masih aktif)
-- Jalankan di Supabase Dashboard > SQL Editor SEBELUM deploy frontend baru.
--
-- Yang dibuat: hash bcrypt untuk password, sesi 12 jam, penguncian percobaan
-- login, log audit, dan RPC untuk login / ganti sandi / kelola pengguna.
-- Tahap ini belum menutup akses publik ke tabel; itu tugas 02_lockdown.sql.
-- ============================================================================
begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ── Kolom baru di app_users ────────────────────────────────────────────────
alter table public.app_users add column if not exists password_hash text;
-- Atas keputusan pemilik aplikasi, dari akun lama hanya DEV yang wajib ganti sandi.
-- Password akun lain pernah bisa dibaca publik; reset lewat Settings bila perlu.
-- Akun baru dan akun yang direset tetap wajib ganti. Blok ini hanya berlaku sekali.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
              and table_name = 'app_users' and column_name = 'must_change_password') then
    return;
  end if;
  alter table public.app_users add column must_change_password boolean not null default true;
  update public.app_users set must_change_password = false where upper(trim(role)) is distinct from 'DEV';
end $$;
alter table public.app_users add column if not exists password_changed_at timestamptz;
alter table public.app_users alter column password drop not null;

update public.app_users
   set password_hash = extensions.crypt(password, extensions.gen_salt('bf', 10))
 where password is not null and password_hash is null;

-- Selama masa transisi, aplikasi lama masih menulis kolom password.
create or replace function public.app_sync_password_hash() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if new.password is not null
     and (tg_op = 'INSERT' or new.password is distinct from old.password) then
    new.password_hash := extensions.crypt(new.password, extensions.gen_salt('bf', 10));
    new.must_change_password := upper(trim(new.role)) is not distinct from 'DEV';
  end if;
  return new;
end $$;
drop trigger if exists app_sync_password_hash on public.app_users;
create trigger app_sync_password_hash before insert or update of password
  on public.app_users for each row execute function public.app_sync_password_hash();

-- ── Sesi dan log audit ─────────────────────────────────────────────────────
create table if not exists public.app_sessions (
  token_hash text primary key,          -- hanya hash token yang disimpan
  nik        text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists app_sessions_nik_idx on public.app_sessions (nik);

create table if not exists public.app_audit_log (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  nik    text,
  action text not null,
  target text
);
create index if not exists app_audit_log_login_idx on public.app_audit_log (lower(nik), action, at desc);

alter table public.app_sessions  enable row level security;
alter table public.app_audit_log enable row level security;
revoke all on public.app_sessions, public.app_audit_log from anon, authenticated;

-- ── Fungsi internal ────────────────────────────────────────────────────────
create or replace function public.app_token_hash() returns text
language sql stable set search_path = pg_catalog, pg_temp as $$
  select encode(extensions.digest(
    nullif(nullif(current_setting('request.headers', true), '')::json ->> 'x-app-session', ''),
    'sha256'), 'hex')
$$;

create or replace function public.app_session_user() returns public.app_users
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select u.* from public.app_sessions s
    join public.app_users u on u.nik = s.nik
   where s.token_hash = public.app_token_hash() and s.expires_at > now()
$$;

-- Role pemilik sesi; NULL bila tidak login atau masih wajib ganti sandi.
-- Fungsi inilah yang dipakai semua kebijakan RLS.
create or replace function public.app_role() returns text
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select case when upper(u.role) = 'REGIONAL' then 'ADMIN' else upper(u.role) end
    from public.app_sessions s
    join public.app_users u on u.nik = s.nik
   where s.token_hash = public.app_token_hash()
     and s.expires_at > now()
     and not u.must_change_password
$$;

create or replace function public.app_user_json(u public.app_users) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object(
    'nik', u.nik, 'name', u.name, 'plant', u.plant,
    'role', case when upper(u.role) = 'REGIONAL' then 'ADMIN' else upper(u.role) end,
    'jabatan', u.jabatan, 'unit_name', u.unit_name,
    'must_change_password', u.must_change_password)
$$;

-- Standar passphrase: minimal 16 karakter (materi Go-Digi, slide 9).
-- bcrypt hanya memakai 72 byte pertama, jadi yang lebih panjang ditolak.
create or replace function public.app_password_problem(p_password text, p_nik text) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select case
    when p_password is null or length(p_password) < 16 then 'Kata sandi minimal 16 karakter.'
    when octet_length(p_password) > 72 then 'Kata sandi maksimal 72 karakter.'
    when length(p_nik) >= 4 and position(lower(p_nik) in lower(p_password)) > 0 then 'Kata sandi tidak boleh memuat NIK.'
    when length(regexp_replace(p_password, '(.)\1+', '\1', 'g')) < 8 then 'Kata sandi terlalu mudah ditebak.'
  end
$$;

-- ── RPC publik ─────────────────────────────────────────────────────────────
create or replace function public.app_login(p_nik text, p_password text) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
declare
  v_nik   text := lower(left(trim(coalesce(p_nik, '')), 64));
  u       public.app_users;
  v_fail  int;
  v_token text;
begin
  perform pg_advisory_xact_lock(hashtext('app_login:' || v_nik));

  select count(*) into v_fail from public.app_audit_log a
   where lower(a.nik) = v_nik and a.action = 'login_failed'
     and a.at > now() - interval '15 minutes'
     and a.at > coalesce((select max(b.at) from public.app_audit_log b
                           where lower(b.nik) = v_nik
                             and b.action in ('login', 'password_reset')), '-infinity');
  if v_fail >= 5 then
    return jsonb_build_object('error', 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.');
  end if;

  select * into u from public.app_users where lower(nik) = v_nik limit 1;

  -- Untuk NIK tak dikenal hash tetap dihitung, agar lama respons tidak membocorkan NIK.
  if extensions.crypt(coalesce(p_password, ''),
       coalesce(u.password_hash, '$2a$10$abcdefghijklmnopqrstuuPTmTXFRHfvGqXKFYtMvlpHzR.oBvXuG'))
     is distinct from u.password_hash then
    insert into public.app_audit_log (nik, action) values (v_nik, 'login_failed');
    return jsonb_build_object('error', 'NIK atau password salah.');
  end if;

  delete from public.app_sessions where expires_at < now();
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.app_sessions (token_hash, nik, expires_at)
    values (encode(extensions.digest(v_token, 'sha256'), 'hex'), u.nik, now() + interval '12 hours');
  insert into public.app_audit_log (nik, action) values (u.nik, 'login');
  return jsonb_build_object('token', v_token, 'user', public.app_user_json(u));
end $$;

create or replace function public.app_me() returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select public.app_user_json(u) from public.app_session_user() u where u.nik is not null
$$;

create or replace function public.app_logout() returns void
language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  delete from public.app_sessions where token_hash = public.app_token_hash()
$$;

create or replace function public.app_change_password(p_current text, p_new text) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
declare
  u public.app_users := public.app_session_user();
  v_problem text;
begin
  if u.nik is null then
    return jsonb_build_object('error', 'Sesi berakhir. Silakan login ulang.');
  end if;
  if extensions.crypt(coalesce(p_current, ''), u.password_hash) is distinct from u.password_hash then
    insert into public.app_audit_log (nik, action) values (u.nik, 'password_change_failed');
    return jsonb_build_object('error', 'Password saat ini salah.');
  end if;
  if p_new = p_current then
    return jsonb_build_object('error', 'Kata sandi baru harus berbeda dari yang lama.');
  end if;
  v_problem := public.app_password_problem(p_new, u.nik);
  if v_problem is not null then return jsonb_build_object('error', v_problem); end if;

  update public.app_users
     set password_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)),
         must_change_password = false, password_changed_at = now()
   where nik = u.nik;
  delete from public.app_sessions where nik = u.nik and token_hash <> public.app_token_hash();
  insert into public.app_audit_log (nik, action) values (u.nik, 'password_changed');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.app_list_users() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  if coalesce(public.app_role(), '') not in ('ADMIN', 'DEV') then
    return jsonb_build_object('error', 'Akses ditolak.');
  end if;
  return jsonb_build_object('users', coalesce((
    select jsonb_agg(public.app_user_json(u) order by u.role, u.plant, u.nik)
      from public.app_users u), '[]'::jsonb));
end $$;

-- Membuat atau mengubah pengguna. p_password kosong = sandi tidak diubah.
create or replace function public.app_save_user(
  p_nik text, p_name text, p_role text, p_plant text, p_jabatan text,
  p_unit_name text, p_password text, p_create boolean) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
declare
  me        public.app_users := public.app_session_user();
  v_me_role text := public.app_role();
  v_nik     text := trim(coalesce(p_nik, ''));
  v_role    text := upper(trim(coalesce(p_role, '')));
  v_pass    text := nullif(p_password, '');
  v_old     public.app_users;
  v_problem text;
begin
  if coalesce(v_me_role, '') not in ('ADMIN', 'DEV') then
    return jsonb_build_object('error', 'Akses ditolak.');
  end if;
  if v_nik = '' or v_role not in ('USER', 'UNIT', 'ADMIN', 'DEV', 'TRIAL') then
    return jsonb_build_object('error', 'NIK atau role tidak valid.');
  end if;
  select * into v_old from public.app_users where lower(nik) = lower(v_nik) limit 1;
  if v_me_role <> 'DEV' and (v_role = 'DEV' or upper(v_old.role) = 'DEV') then
    return jsonb_build_object('error', 'Hanya role DEV yang boleh mengelola akun DEV.');
  end if;
  if v_pass is not null then
    v_problem := public.app_password_problem(v_pass, v_nik);
    if v_problem is not null then return jsonb_build_object('error', v_problem); end if;
  end if;

  if p_create then
    if v_old.nik is not null then return jsonb_build_object('error', 'NIK sudah terdaftar.'); end if;
    if v_pass is null then return jsonb_build_object('error', 'Kata sandi awal wajib diisi.'); end if;
    insert into public.app_users (nik, name, role, plant, jabatan, unit_name, password_hash, must_change_password)
      values (v_nik, p_name, v_role, p_plant, p_jabatan, p_unit_name,
              extensions.crypt(v_pass, extensions.gen_salt('bf', 10)), v_role <> 'TRIAL');
  else
    if v_old.nik is null then return jsonb_build_object('error', 'Pengguna tidak ditemukan.'); end if;
    update public.app_users
       set name = p_name, role = v_role, plant = p_plant, jabatan = p_jabatan, unit_name = p_unit_name
     where nik = v_old.nik;
    if v_pass is not null then
      update public.app_users
         set password_hash = extensions.crypt(v_pass, extensions.gen_salt('bf', 10)),
             must_change_password = (v_role <> 'TRIAL')
       where nik = v_old.nik;
      delete from public.app_sessions where nik = v_old.nik;
      insert into public.app_audit_log (nik, action, target) values (v_old.nik, 'password_reset', me.nik);
    end if;
  end if;
  insert into public.app_audit_log (nik, action, target)
    values (me.nik, case when p_create then 'user_created' else 'user_updated' end, v_nik);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.app_delete_user(p_nik text) returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
declare
  me    public.app_users := public.app_session_user();
  v_old public.app_users;
begin
  if coalesce(public.app_role(), '') not in ('ADMIN', 'DEV') then
    return jsonb_build_object('error', 'Akses ditolak.');
  end if;
  select * into v_old from public.app_users where nik = p_nik;
  if v_old.nik is null then return jsonb_build_object('error', 'Pengguna tidak ditemukan.'); end if;
  if v_old.nik = me.nik then return jsonb_build_object('error', 'Tidak dapat menghapus akun sendiri.'); end if;
  if upper(v_old.role) = 'DEV' and public.app_role() <> 'DEV' then
    return jsonb_build_object('error', 'Hanya role DEV yang boleh mengelola akun DEV.');
  end if;
  delete from public.app_sessions where nik = v_old.nik;
  delete from public.app_users where nik = v_old.nik;
  insert into public.app_audit_log (nik, action, target) values (me.nik, 'user_deleted', v_old.nik);
  return jsonb_build_object('ok', true);
end $$;

-- ── Hak eksekusi: fungsi internal tidak boleh dipanggil lewat API ──────────
revoke all on function
  public.app_sync_password_hash(), public.app_token_hash(), public.app_session_user(),
  public.app_user_json(public.app_users), public.app_password_problem(text, text)
  from public, anon, authenticated;
grant execute on function
  public.app_role(), public.app_login(text, text), public.app_me(), public.app_logout(),
  public.app_change_password(text, text), public.app_list_users(),
  public.app_save_user(text, text, text, text, text, text, text, boolean),
  public.app_delete_user(text)
  to anon, authenticated;

-- Data hasil impor membawa id sendiri, jadi penghitung id dimajukan agar unggahan
-- PDF berikutnya tidak bentrok.
do $$
declare v_seq text;
begin
  if to_regclass('public.pdf_uploads') is null then return; end if;
  v_seq := pg_get_serial_sequence('public.pdf_uploads', 'id');
  if v_seq is null then return; end if;
  perform setval(v_seq, greatest((select coalesce(max(id), 0) from public.pdf_uploads) + 1,
                                 nextval(v_seq)), false);
end $$;

commit;

notify pgrst, 'reload schema';

-- Tanda berhasil: baris ini harus muncul di panel Results.
select '01_auth AKTIF' as status, count(*) as jumlah_akun, count(password_hash) as akun_siap_login
  from public.app_users;
