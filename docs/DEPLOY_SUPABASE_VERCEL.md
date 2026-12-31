# Panduan Deploy Supabase + Vercel (Tahap 4)

Dokumen ini merangkum hasil audit kesiapan produksi serta langkah deploy **Aplikasi Buku Induk Siswa Digital** menggunakan **Supabase** (PostgreSQL + Private Storage) dan **Vercel** (Vercel Services: frontend Vite + backend NestJS serverless).

> Catatan: Fitur **Vercel Services** (`services` di `vercel.json`) berstatus **Beta** pada semua paket Vercel.

---

## 1. Status Kesiapan Saat Ini

### Supabase (`buku-induk-siswa`)
- **Project Ref:** `mcvcddypxqbfwktjgbeh`
- **Project URL:** `https://mcvcddypxqbfwktjgbeh.supabase.co`
- **Region:** `ap-southeast-1` (PostgreSQL 17.12, status `ACTIVE_HEALTHY`)
- **Migrasi Supabase MCP sudah diterapkan:**
  - `20261231141507` (`init_buku_induk_schema`)
  - `20261231141517` (`enable_rls_and_lock_public_api`)
- **Tabel:** Seluruh 15 tabel di schema `public` sudah tersedia dengan **RLS aktif** dan **tanpa grant** untuk role `anon` maupun `authenticated` (default-deny karena seluruh akses database melalui backend NestJS + Prisma).
- **Seed awal:**
  - `public.instalasi`: `id = 1`, `admin_awal_dibuat = false`, `dibuat_pada = NULL`
  - `public.sekolah`: `id = 1`, kolom profil masih kosong (diisi Admin lewat `/profil-sekolah` setelah setup awal)
  - `public.pengguna`: `0` baris (belum ada Admin awal)
- **Supabase Storage:**
  - Bucket privat `buku-induk-storage` (`public = false`, limit `10 MB`)
  - MIME yang diizinkan: `image/jpeg`, `image/png`, `application/pdf`, `text/csv`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `application/vnd.ms-excel`, `application/octet-stream`

### Codebase & Build
- `backend`: `npm run typecheck` dan `npm run build` (`prisma generate && nest build`) **lulus**
  - `dist/serverless.js` tersedia untuk entrypoint `backend/api/index.ts`
  - Prisma Client memiliki `binaryTargets = ["native", "rhel-openssl-3.0.x"]` (`libquery_engine-rhel-openssl-3.0.x.so.node` `16.73 MB`)
  - `@sparticuz/chromium` `158.0.1` (`72.98 MB` terkompresi `.br`) dan `puppeteer-core` `26.3.0` terverifikasi kompatibel pada Node.js `>=22.17.0`
- `frontend`: `npm run typecheck` dan `npm run build` (`tsc -b && vite build`) **lulus**
  - Seluruh panggilan API menggunakan path relatif `/api/v1` (satu origin dengan Vercel rewrite, tidak ada URL `localhost` hardcoded)
- `vercel.json`: sudah menyertakan `node_modules/.prisma/client/**` dan `node_modules/@sparticuz/chromium/**` pada `includeFiles` fungsi backend (`maxDuration: 60`).

---

## 2. Temuan Penting Sebelum Deploy

1. **Versi Node.js Vercel wajib `22.x` atau `24.x` (bukan `20.x`)**
   - `@sparticuz/chromium@158.0.1` mensyaratkan Node `^22.17.0 || ^24.0.0 || >=26.0.0` dan bersifat ESM.
   - `puppeteer-core@26.3.0` mensyaratkan Node `>=22.12.0`.
   - `backend/package.json` kini mencantumkan `"engines": { "node": ">=22.17.0" }`. Pastikan di Vercel Project Settings > Build and Deployment, **Node.js Version** diatur ke **22.x** (disarankan untuk kompatibilitas `bcrypt@5.1.1`) atau **24.x**.

2. **Batas ukuran body request Vercel Serverless (4.5 MB)**
   - Upload melalui Vercel Functions dibatasi platform maksimal **4.5 MB** per request (di atas itu Vercel mengembalikan `413 FUNCTION_PAYLOAD_TOO_LARGE` sebelum mencapai NestJS).
   - Logo sekolah & foto siswa (maks 2 MB) aman. Untuk impor Daftar PD `.xlsx`/`.csv`, pastikan ukuran file di bawah **4.5 MB** saat berjalan di Vercel.

3. **Sinkronisasi tabel `_prisma_migrations` (jika memakai `prisma migrate deploy`)**
   - Karena skema di Supabase dibuat melalui migrasi Supabase MCP, tabel `_prisma_migrations` belum ada di Supabase.
   - Jangan menjalankan `prisma migrate deploy` langsung tanpa baseline karena tabel sudah ada. Jika suatu saat ingin beralih ke workflow migrasi Prisma CLI, jalankan sekali dari `backend/` memakai `DIRECT_URL` Supabase:
     ```bash
     npx prisma migrate resolve --applied 20261231000000_init
     ```

4. **Supabase Security & Performance Advisors**
   - Advisor keamanan melaporkan 15 info `rls_enabled_no_policy` — ini **disengaja** (default-deny) karena aplikasi tidak memakai Supabase Data API di frontend, dan hak akses `anon`/`authenticated` sudah dicabut.
   - Advisor performa melaporkan 23 FK tanpa covering index (`INFO`). Untuk skala satu sekolah ratusan–ribuan siswa, dampaknya kecil dan dapat ditambahkan belakangan lewat migrasi indeks jika hasil `EXPLAIN` menunjukkan kebutuhan.

5. **Kerahasiaan Kunci**
   - Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`, atau `JWT_SECRET` pada variabel `VITE_*` di frontend atau commit ke Git.

6. **Pemulihan Akun Admin (`pulihkan-admin`)**
   - Karena Vercel serverless tidak menyediakan shell permanen, bila Admin terkunci/lupa kata sandi di produksi, jalankan skrip dari mesin lokal/admin tepercaya di folder `backend/` dengan `DATABASE_URL` diarahkan sementara ke Supabase (Session Pooler port `5432`):
     ```bash
     npm run pulihkan-admin -- --username admin
     ```

---

## 3. Langkah Deploy ke Vercel

### A. Push Repositori ke GitHub
Saat ini repositori lokal belum memiliki `git remote`. Buat repositori privat di GitHub, lalu hubungkan dan push:

```bash
git remote add origin https://github.com/<akun>/<repo>.git
git branch -M main
git push -u origin main
```

### B. Impor Project di Vercel
1. Buka dashboard Vercel > **Add New... > Project** dan impor repositori GitHub.
2. Biarkan **Root Directory** pada root repositori (karena `vercel.json` menggunakan `services` yang menunjuk ke `frontend` dan `backend`).
3. Pada **Settings > Build and Deployment**, pastikan **Node.js Version** = `22.x` (atau `24.x`).

### C. Isi Environment Variables di Vercel (Production & Preview)
Tambahkan variabel berikut pada **Settings > Environment Variables** di Vercel:

| Variabel | Nilai | Keterangan |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql://postgres.mcvcddypxqbfwktjgbeh:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1` | Salin persis string **Transaction Pooler (port 6543)** dari Supabase Dashboard > Connect |
| `DIRECT_URL` | `postgresql://postgres.mcvcddypxqbfwktjgbeh:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres` | Salin string **Session Pooler (port 5432)** (atau Direct jika tersedia IPv6) |
| `JWT_SECRET` | *(string acak minimal 32 karakter)* | Buat dengan `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `JWT_COOKIE_NAME` | `buku_induk_session` | Nama cookie sesi HttpOnly |
| `COOKIE_SECURE` | `true` | Wajib `true` pada HTTPS Vercel |
| `COOKIE_SAME_SITE` | `lax` | Aman karena frontend & `/api/v1` berada di satu origin |
| `NODE_ENV` | `production` | Mengaktifkan `trust proxy` dan mode produksi |
| `FRONTEND_ORIGIN` | `https://<domain-vercel-anda>.vercel.app` | Ganti dengan domain produksi Vercel (pisah koma bila ada custom domain) |
| `STORAGE_DRIVER` | `supabase` | Wajib `supabase` pada Vercel (filesystem serverless bersifat ephemeral) |
| `SUPABASE_URL` | `https://mcvcddypxqbfwktjgbeh.supabase.co` | URL project Supabase `buku-induk-siswa` |
| `SUPABASE_SERVICE_ROLE_KEY` | *(salin dari Supabase > Project Settings > API)* | **Rahasia server** — jangan ekspos ke frontend |
| `SUPABASE_STORAGE_BUCKET` | `buku-induk-storage` | Nama bucket privat yang sudah dibuat |

> Catatan: `TZ` adalah variabel **reserved** di Vercel (`env_key_reserved`) sehingga tidak perlu ditambahkan — `main.ts`, `serverless.ts`, dan seluruh formatter tanggal sudah menetapkan `Asia/Jakarta` secara otomatis. `STORAGE_PATH` dan `PUPPETEER_EXECUTABLE_PATH` juga **tidak perlu diisi** di Vercel karena penyimpanan memakai Supabase Storage dan cetak PDF otomatis memakai `@sparticuz/chromium` saat `VERCEL=1`.

### D. Jalankan Deploy & Perbarui `FRONTEND_ORIGIN`
1. Klik **Deploy**.
2. Setelah URL produksi Vercel terbentuk (mis. `https://app-buku-induk.vercel.app`), pastikan nilai `FRONTEND_ORIGIN` sudah sesuai lalu lakukan **Redeploy** bila baru diubah.

> Alternatif CLI (jika sudah memasang Vercel CLI):
> ```bash
> npm i -g vercel
> vercel login
> vercel link
> vercel --prod
> ```

---

## 4. Checklist Smoke Test Pasca-Deploy

Jalankan berurutan setelah deploy produksi selesai:

1. **Cek API & koneksi DB:** Buka `https://<domain>/api/v1/setup/status` -> harus mengembalikan `{"admin_awal_dibuat":false}`.
2. **Setup Admin awal:** Buka `https://<domain>/` -> otomatis mengarah ke `/setup`. Buat akun Admin awal, pastikan setelah selesai `POST /api/v1/setup/admin-awal` terkunci (`409`).
3. **Login & cookie HTTPS:** Masuk di `/login`, pastikan sesi bertahan saat reload (cookie `HttpOnly; Secure; SameSite=Lax`).
4. **Profil Sekolah + Logo (Supabase Storage):** Isi nama sekolah & kepala sekolah, unggah logo PNG/JPG <= 2 MB -> muat ulang halaman dan pastikan logo tampil dari bucket privat `buku-induk-storage`.
5. **Data Master:** Buat 1 Tahun Pelajaran `Berjalan` dan minimal 1–2 Kelas.
6. **Data Siswa + Foto:** Tambah 1 siswa dan unggah pasfoto <= 2 MB -> pastikan tampil kembali setelah reload.
7. **Cetak Buku Induk PDF (`@sparticuz/chromium`):** Buka detail siswa dan cetak PDF satuan, lalu coba cetak batch dari `/cetak` -> verifikasi file PDF valid, logo/foto muncul, dan waktu eksekusi di bawah `60s`.
8. **Impor Dapodik:** Uji unggah `daftar-pd-dummy-50-valid.xlsx` (ukuran < 4.5 MB) -> pratinjau -> jalankan impor -> unduh log `.xlsx`/`.csv`.
9. **Ekspor Cadangan & Log Aktivitas:** Unduh cadangan `.xlsx` dan `.csv`, lalu cek `/log-aktivitas` mencatat seluruh aksi di atas.
10. **Pantau Logs Vercel:** Periksa tab **Logs** di dashboard Vercel untuk memastikan tidak ada error koneksi Postgres pooler, `bcrypt`, `libquery_engine`, atau `@sparticuz/chromium`.
