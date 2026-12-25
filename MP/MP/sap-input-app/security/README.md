# Penerapan perbaikan keamanan

Urutannya penting. Setelah langkah 3, versi lama aplikasi tidak bisa login lagi.

## 0. Ganti kredensial yang sudah bocor

Repositori ini pernah publik dan memuat kredensial di kode serta riwayat commit.
Menghapusnya dari kode tidak cukup; nilainya harus diganti.

- [ ] Ubah repositori GitHub menjadi **private**
- [ ] Password database Supabase (Settings > Database)
- [ ] Password SSH `ubuntu` di VPS; lebih baik pakai SSH key dan matikan login password
- [ ] Password gateway GoWA
- [ ] Password akun CMMS yang dipakai bot laporan
- [ ] Token GitHub di `git remote -v`: cabut, lalu `git remote set-url origin https://github.com/<owner>/<repo>.git`

## 1. Siapkan database dan environment

1. Jalankan `01_auth.sql` di Supabase > SQL Editor. Aplikasi lama tetap berjalan.
2. Di Vercel > Environment Variables, isi `GOWA_USER` dan `GOWA_PASS` (nilai baru).
   `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` tetap diperlukan.

## 2. Deploy frontend

Push ke `main`, lalu login dengan akun **DEV** dan ganti sandinya. Akun master
`Admin` yang dulu tertanam di kode tidak berlaku lagi.

## 3. Kunci tabel

Jalankan `02_lockdown.sql`. Skrip menolak berjalan bila belum ada akun DEV yang
mengganti sandi. Kolom password teks asli dihapus permanen. Hasil kueri di akhir
skrip harus kosong.

## 4. Bot laporan WhatsApp di VPS

Laporan yang membuka aplikasi (rekap HM dan kendaraan) sekarang perlu login. Rekap HM sedang dijeda (`ENABLE_REKAP_HM`), jadi lakukan ini sebelum mengaktifkannya lagi atau memperbarui skrip di VPS:

1. Di Settings > Tambah User, buat akun role **TRIAL (hanya baca)**, misalnya `BOT_LAPORAN`.
2. Perbarui `/var/www/pmreg5/scripts/run_wa_report.js` di VPS.
3. Tambahkan ke `/var/www/pmreg5/.env`: `REPORT_BOT_NIK`, `REPORT_BOT_PASSWORD`,
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `GOWA_USER`, `GOWA_PASS`,
   `CMMS_USER`, `CMMS_PASS`.

## 5. Sandi pengguna

Hanya akun DEV yang wajib mengganti sandi saat login berikutnya. Akun lain tetap
memakai sandi lamanya. Karena sandi lama pernah terbuka, siapa pun yang pernah
menyalinnya masih bisa masuk. Reset akun ADMIN lewat Settings sesegera mungkin;
akun yang direset wajib mengganti sandi saat login.

## Pindah ke project Supabase baru

Pakai urutan ini bila pemilik database lama tidak bisa dihubungi. Database lama hanya dibaca.

1. Buat project baru, lalu jalankan `00_schema.sql` di SQL Editor project **baru**.
2. Di folder `sap-input-app`, jalankan `node security/migrate_data.mjs`. Isi URL
   project dan secret key saat diminta. Hasilnya harus `SELESAI`.
3. Jalankan `01_auth.sql`. `akun_siap_login` harus sama dengan `jumlah_akun`.
4. Di Vercel, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (publishable key)
   dari project baru, lalu deploy ulang. Keduanya wajib diisi; kalau kosong,
   aplikasi kembali memakai database lama.
5. Login dengan akun DEV, ganti sandinya, lalu jalankan `02_lockdown.sql`.

Hanya akun DEV yang mendapat sandi awal baru, tersimpan di `pmreg5-sandi-awal.csv`
di folder pengguna Windows. Hapus file itu setelah sandinya diganti. Akun lain
tetap memakai sandi lamanya.
Data yang diisi di aplikasi lama setelah penyalinan tidak ikut pindah.

## Skrip bantu

Skrip di folder ini membaca kredensial dari environment (`SSH_PASS`,
`DATABASE_URL`, `GOWA_PASS`, `CMMS_USER`, `CMMS_PASS`). Simpan di `.env.local`:

```
node --env-file=.env.local check_logs.mjs
```

## Memeriksa log

```sql
select at, nik, action, target from app_audit_log order by at desc limit 100;
```
