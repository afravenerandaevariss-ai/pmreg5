# Environment variable server

Isi di Vercel (Settings > Environment Variables) untuk Production dan Preview. Jangan memakai awalan `VITE_`, karena nilai berawalan itu ikut terkirim ke browser.

| Nama | Wajib | Isi |
|---|---|---|
| `SUPABASE_SERVICE_KEY` | Ya | Secret key dari Supabase (Settings > API Keys) |
| `SESSION_SECRET` | Ya | Teks acak minimal 32 karakter |
| `GOWA_URL`, `GOWA_USER`, `GOWA_PASS` | Untuk kirim WhatsApp dari situs | Akun gateway WhatsApp |
| `FONNTE_TOKEN` | Hanya kalau memakai Fonnte | Token Fonnte |
| `ADMIN_PASSWORD` | Tidak | Mengaktifkan akun `Admin`, minimal 12 karakter. Dipakai juga untuk membuka kunci situs DEV |

Tanpa dua nilai wajib pertama, semua login gagal.
