# 🌐 PortalData Kabupaten Malang — Backend API (BFF)

[![Node.js Version](https://img.shields.io/badge/Node.js-24.x-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Express.js](https://img.shields.io/badge/Express.js-4.19-000000?logo=express&logoColor=white)](https://expressjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Swagger](https://img.shields.io/badge/Swagger-OpenAPI%203.0-85EA2D?logo=swagger&logoColor=black)](http://localhost:3000/api-docs)

Backend API ini adalah layer **Backend for Frontend (BFF)** untuk aplikasi **PortalData Kabupaten Malang**. Backend menjembatani frontend (Vue 3 + TypeScript) dengan penyedia data utama daerah, **API Malang Kab. Satu Data (Kamasuta)** (`https://kamasuta.malangkab.go.id/api`), sekaligus melayani data yang disimpan sendiri di PostgreSQL (katalog UMKM, publikasi, infografis, dashboard, autentikasi admin, dan analitik).

Dokumen ini terdiri dari dua bagian:

- **Bagian A — Panduan Mitra (penting):** langkah berurutan dari nol sampai aplikasi berhasil jalan dan terverifikasi di server Diskominfo.
- **Bagian B — Referensi Teknis:** arsitektur, struktur folder, tabel endpoint aktual, konfigurasi, dan catatan keamanan.

## 📑 Daftar Isi

- [Bagian A — Panduan Mitra: Clone sampai Berhasil Jalan](#bagian-a--panduan-mitra-clone-sampai-berhasil-jalan)
  - [A1. Prasyarat & persiapan](#a1-prasyarat--persiapan)
  - [A2. Instalasi tools (Node.js, PostgreSQL, Git)](#a2-instalasi-tools-nodejs-postgresql-git)
  - [A3. Clone repository](#a3-clone-repository)
  - [A4. Buat database & user PostgreSQL](#a4-buat-database--user-postgresql)
  - [A5. Konfigurasi `.env`](#a5-konfigurasi-env)
  - [A6. Install dependencies](#a6-install-dependencies)
  - [A7. Generate Prisma Client & migrasi database](#a7-generate-prisma-client--migrasi-database)
  - [A8. Seed database](#a8-seed-database)
  - [A9. Seed cache dataset (opsional, terpisah dari seed database)](#a9-seed-cache-dataset-opsional-terpisah-dari-seed-database)
  - [A10. Buat akun admin pertama](#a10-buat-akun-admin-pertama)
  - [A11. Build & jalankan dengan PM2](#a11-build--jalankan-dengan-pm2)
  - [A12. Verifikasi berhasil](#a12-verifikasi-berhasil)
  - [A13. Opsional: publikasikan ke jaringan / domain](#a13-opsional-publikasikan-ke-jaringan--domain)
  - [A14. Operasional rutin & update](#a14-operasional-rutin--update)
  - [A15. Troubleshooting](#a15-troubleshooting)
- [Bagian B — Referensi Teknis](#bagian-b--referensi-teknis)
  - [B1. Arsitektur BFF](#b1-arsitektur-bff)
  - [B2. Struktur folder](#b2-struktur-folder)
  - [B3. Tabel endpoint aktual](#b3-tabel-endpoint-aktual)
  - [B4. Environment variables](#b4-environment-variables)
  - [B5. Scripts](#b5-scripts)
  - [B6. Format respons & penanganan error](#b6-format-respons--penanganan-error)
  - [B7. Keamanan & keterbatasan yang harus diketahui](#b7-keamanan--keterbatasan-yang-harus-diketahui)
  - [B8. Catatan deployment Vercel (alternatif, bukan jalur panduan ini)](#b8-catatan-deployment-vercel-alternatif-bukan-jalur-panduan-ini)

---

# Bagian A — Panduan Mitra: Clone sampai Berhasil Jalan

> **Target panduan ini:** satu server (server Diskominfo) menjalankan PostgreSQL dan aplikasi sekaligus. Aplikasi production dijalankan dengan PM2. Ikuti langkah **berurutan** — jangan melompat, karena langkah berikutnya bergantung pada hasil langkah sebelumnya.

## A1. Prasyarat & persiapan

**Tujuan:** memastikan kondisi server dan semua nilai rahasia sudah siap sebelum menyentuh kode.

1. **Deteksi sistem operasi server** (langkah ini menentukan perintah pada A2 dan A11):

   ```bash
   # Linux:
   uname -a && cat /etc/os-release

   # Windows (PowerShell):
   systeminfo | findstr /B /C:"OS Name" /C:"OS Version"
   ```

   Panduan ini menuliskan contoh **Linux** sebagai jalur utama dan alternatif **Windows** bila berbeda. Perintah inti setelah A2 (clone, `.env`, npm, Prisma, migrasi, seed) identik di kedua OS.

2. **Siapkan akses internet dari server** ke GitHub dan ke `https://kamasuta.malangkab.go.id` (server harus bisa membuka keduanya, karena aplikasi mengambil data dataset dari Kamasuta).

3. **Siapkan kredensial yang hanya boleh hidup di file `.env` server**, diperoleh dari pengelola terkait:
   - Email & password akun Kamasuta.
   - Password database yang akan Anda buat pada A4.
   - Dua secret JWT akan digenerate sendiri pada A5.

   > [!WARNING]
   > Jangan pernah menulis nilai-nilai di atas ke repository Git, chat, atau dokumen. File `.env` sudah masuk `.gitignore` — pastikan file itu tidak ikut ter-commit.

4. **Tentukan nilai-nilai berikut** (contoh di panduan ini memakai nama yang sama di semua langkah):

   | Nilai | Contoh yang dipakai di panduan |
   | :--- | :--- |
   | Nama database | `portaldata` |
   | User database aplikasi | `portaldata` |
   | Password database | `<password_kuat_anda>` (ganti dengan nilai asli pilihan Anda) |
   | Port aplikasi | `3000` |

## A2. Instalasi tools (Node.js, PostgreSQL, Git)

**Tujuan:** server memiliki Git, Node.js **24.x**, dan PostgreSQL yang berjalan sebagai service.

Versi Node.js mengikuti field `engines` di `package.json` (`24.x`). Jangan memakai Node 20.x untuk deploy ini.

### A2.1 Linux (Ubuntu/Debian)

```bash
# Git + build tools
sudo apt-get update
sudo apt-get install -y git curl

# Node.js 24.x via NodeSource
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs

# PostgreSQL (native, satu server dengan aplikasi)
sudo apt-get install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql

# PM2 (process manager production)
sudo npm install -g pm2
```

### A2.2 Windows Server

1. Unduh dan jalankan installer **Node.js LTS versi 24.x** dari `https://nodejs.org`, lalu installer **PostgreSQL** dari `https://www.postgresql.org/download/windows/` (saat instalasi PostgreSQL, ingat password user `postgres` yang Anda tetapkan — akan dipakai pada A4).
2. Git untuk Windows dari `https://git-scm.com/download/win` (atau `winget install Git.Git`).
3. Buka **PowerShell baru** (agar PATH terbaca), lalu pasang PM2:

   ```powershell
   npm install -g pm2
   ```

### A2.3 Verifikasi instalasi

Perintah berikut harus berhasil di kedua OS sebelum lanjut:

```bash
git --version
node -v      # harus v24.x
npm -v
psql --version
pm2 --version
```

## A3. Clone repository

**Tujuan:** mendapatkan seluruh kode, snapshot dataset, skema & migrasi Prisma, dan file data seed.

```bash
git clone <URL_REPO_GITHUB>
cd portaldata-api
```

> Ganti `<URL_REPO_GITHUB>` dengan URL repository dari pengelola. Bila repository bersifat privat, mitra memerlukan akun/token akses GitHub yang diberikan pengelola.

Yang ikut ter-clone dan penting diketahui:

- `data/datasets-cache.json` dan `data/kategori-cache.json` — snapshot seluruh dataset Kamasuta, sehingga fitur pencarian langsung bisa dipakai tanpa mengunduh ulang.
- `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `prisma/seeds/` — skema database, riwayat migrasi, dan kode seed. Folder ini memang ter-push penuh ke Git.
- `data/publications.json`, `data/umkm-products.json`, `data/umkm-stores.json` — bahan seed database pada A8.

Contoh tampilan berhasil (nama isi folder boleh berbeda urutan):

```text
portaldata-api/
├── api/            # entry point serverless (tidak dipakai pada panduan server ini)
├── data/           # snapshot dataset + file JSON bahan seed
├── prisma/         # schema, migrations, seed
├── src/            # kode aplikasi
├── static/         # gambar statis yang disajikan aplikasi
└── package.json
```

## A4. Buat database & user PostgreSQL

**Tujuan:** membuat database kosong `portaldata` dan user aplikasi khusus, terpisah dari user `postgres`.

### Linux

```bash
sudo -u postgres psql
```

### Windows

Buka `psql` dari menu Start (atau PowerShell bila folder bin PostgreSQL sudah masuk PATH), login sebagai user `postgres`, lalu jalankan perintah yang sama di bawah ini.

### Perintah SQL (sama di kedua OS)

```sql
CREATE DATABASE portaldata;
CREATE USER portaldata WITH PASSWORD '<password_kuat_anda>';
GRANT ALL PRIVILEGES ON DATABASE portaldata TO portaldata;
```

Keluar dari psql dengan `\q`, lalu uji login aplikasi:

```bash
psql -h localhost -U portaldata -d portaldata -c "SELECT 1;"
```

**Berhasil bila** perintah uji mengembalikan `1` tanpa meminta password salah/ditolak. Kegagalan umum: service PostgreSQL belum jalan (Linux: `sudo systemctl enable --now postgresql`), password tidak cocok dengan yang ditulis di A5 nantinya, atau user/database belum dibuat.

## A5. Konfigurasi `.env`

**Tujuan:** seluruh rahasia dan koneksi database tersedia untuk aplikasi dan Prisma CLI.

```bash
# Linux:
cp .env.example .env

# Windows (PowerShell):
Copy-Item .env.example .env
```

Buka `.env` dan isi **semua** nilai berikut (sesuaikan nama database/user/password dengan A4):

```env
PORT=3000
NODE_ENV=production

KAMASUTA_BASE_URL=https://kamasuta.malangkab.go.id/api
KAMASUTA_EMAIL=<email_kamasuta_anda>
KAMASUTA_PASSWORD=<password_kamasuta_anda>

DB_HOST=localhost
DB_PORT=5432
DB_USER=portaldata
DB_PASSWORD=<password_kuat_anda>
DB_NAME=portaldata
DATABASE_URL="postgresql://portaldata:<password_kuat_anda>@localhost:5432/portaldata?schema=public"

JWT_ACCESS_SECRET=<nilai_generate_1>
JWT_REFRESH_SECRET=<nilai_generate_2>
```

Ketentuan penting:

1. **`DATABASE_URL` wajib ditulis eksplisit** — jangan memakai bentuk `${DB_USER}` dari template lama. Variabel `DB_*` hanya referensi bantu menyusun URL; yang dibaca aplikasi dan Prisma adalah `DATABASE_URL`.
2. **Password database berkarakter khusus** (`@`, `:`, `/`, `#`, `?`, `%`) harus di-URL-encode agar URL valid, atau gunakan password yang hanya berisi huruf dan angka. Bentuk paling aman untuk mitra: password huruf+angka.
3. **Generate kedua JWT secret** dengan nilai acak berbeda:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Jalankan dua kali, tempel masing-masing ke `JWT_ACCESS_SECRET` dan `JWT_REFRESH_SECRET`. > [!WARNING]
   Jangan biarkan JWT kosong/placeholder di production. Kode memiliki fallback secret hardcoded (`src/modules/admin-auth/admin-auth.service.ts`) yang diketahui publik dari source code — bila dipakai, token admin dapat dipalsukan siapa pun.

4. Server **tidak akan menyala** bila variabel wajib (`KAMASUTA_BASE_URL`, `KAMASUTA_EMAIL`, `KAMASUTA_PASSWORD`, `DATABASE_URL`) kosong — validasi Zod fail-fast di `src/config/env.ts` akan menghentikan proses dengan pesan error. Ini disengaja.

## A6. Install dependencies

**Tujuan:** memasang semua package sesuai lockfile.

```bash
npm ci
```

Catatan: `package.json` memiliki `postinstall` berupa `prisma skills sync`. Perintah itu non-esensial dan bila gagal proses install tetap lanjut (ditoleransi `|| exit 0`). Pesan kegagalan pada langkah ini **bukan** tanda install gagal; yang menentukan adalah `node_modules` terbuat dan perintah berakhir sukses.

## A7. Generate Prisma Client & migrasi database

**Tujuan:** membuat semua tabel aplikasi di database yang masih kosong.

```bash
npx prisma generate
npx prisma migrate deploy
```

- `prisma generate` membuat Prisma Client untuk dibaca kode aplikasi.
- `prisma migrate deploy` menjalankan seluruh SQL di `prisma/migrations/` secara berurutan dan mencatatnya di tabel `_prisma_migrations`. Inilah jalur production yang benar.

> [!WARNING]
> Jangan memakai `prisma db push` di production (melewati riwayat migrasi), dan **jangan menjalankan file di `query_sql/`** — folder itu SQL legacy UMKM saja dan di bagian akhirnya terdapat `DROP TABLE`/`TRUNCATE` yang akan menghapus tabel.

**Verifikasi:** (sambungkan kembali ke database seperti uji A4)

```sql
\dt
```

Harus muncul tabel antara lain: `admin_users`, `dashboards`, `infographics`, `infographic_images`, `page_views`, `publications`, `umkm_products`, `umkm_stores`.

## A8. Seed database

**Tujuan:** mengisi tabel-tabel di atas dari file JSON yang ikut ter-clone.

```bash
npm run db:seed
```

Perintah ini menjalankan `prisma/seed.ts`, yang secara berurutan mengisi:

1. **Publikasi** dari `data/publications.json` → tabel `publications`.
2. **Produk & toko UMKM** dari `data/umkm-products.json` dan `data/umkm-stores.json` → tabel `umkm_products`, `umkm_stores`.
3. **3 dashboard bawaan** (Panel Harga Komoditas, Data Stunting, Katalog Produk UMKM) → tabel `dashboards`.

Seed bersifat **idempoten** (melewatkan data duplikat berdasarkan URL unik / judul), sehingga aman dijalankan ulang bila ragu — misalnya setelah update data.

**Verifikasi jumlah baris** (via psql ke database `portaldata`):

```sql
SELECT count(*) FROM publications;
SELECT count(*) FROM umkm_products;
SELECT count(*) FROM umkm_stores;
SELECT count(*) FROM dashboards;
```

**Berhasil bila** `umkm_products` dan `umkm_stores` berisi ribuan baris serta `dashboards` berisi `3`. Bila nol, periksa: migrasi A7 sudah jalan, file `data/*.json` ada hasil clone, dan tidak ada error di output `db:seed`.

> Tersedia juga `npm run db:seed-publications` untuk menjalankan seed publikasi saja — perintah ini memakai seeder yang sama dengan `db:seed`, yaitu `seedPublications` di `prisma/seeds/publication.seed.ts` (jalur utama tetap `db:seed`).

## A9. Seed cache dataset (opsional, terpisah dari seed database)

**Tujuan (opsional):** menyegarkan snapshot pencarian dataset dari Kamasuta.

> [!IMPORTANT]
> Langkah ini **berbeda** dari A8. A8 mengisi PostgreSQL dari file JSON lokal. A9 mengunduh seluruh dataset publik Kamasuta (±18 ribu item) menjadi snapshot `data/datasets-cache.json` + `kategori-cache.json`.

Karena snapshot sudah ikut ter-clone pada A3, **langkah ini tidak wajib** — aplikasi langsung bisa mencari dataset. Jalankan hanya bila ingin data terbaru dari Kamasuta dan server memiliki akses internet ke Kamasuta dengan kredensial valid di `.env`:

```bash
npm run seed-cache
```

Output sukses menampilkan total dataset terunduh dan lokasi kedua file snapshot yang ditulis ulang. Setelah aplikasi jalan normal (A11), sinkronisasi serupa juga dilakukan otomatis di latar belakang saat startup dan berkala setiap 60 menit.

## A10. Buat akun admin pertama

**Tujuan:** membuat satu akun admin untuk mengoperasikan fitur terproteksi (CRUD dashboard/infografis dan sejenisnya).

> [!WARNING]
> Endpoint registrasi admin **terbuka tanpa proteksi** (by design untuk pembuatan admin pertama). Buat akun ini **segera setelah migrasi**, dan jangan publikasikan server ke publik sebelum langkah ini selesai.

Aplikasi harus sudah bisa menyala untuk langkah ini. Jalankan aplikasi sesaat di terminal lain (atau lanjutkan ke A11 lebih dulu, lalu kembali ke langkah ini sebelum membuka akses publik):

```bash
npm run build
npm start
```

Di terminal lain, daftarkan admin pertama lalu uji login:

```bash
# Linux & Windows (curl tersedia bawaan sejak Windows 10):
curl -X POST http://localhost:3000/api/v1/admin/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@malangkab.go.id\",\"password\":\"<password_admin_kuat>\",\"name\":\"Admin PortalData\"}"

curl -X POST http://localhost:3000/api/v1/admin/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@malangkab.go.id\",\"password\":\"<password_admin_kuat>\"}"
```

**Berhasil bila** register mengembalikan data user admin dan login mengembalikan token akses. Bila ternyata respons menyatakan email sudah terdaftar, berarti akun admin sudah pernah dibuat — gunakan untuk login, jangan membuat akun admin publik lain yang tidak diketahui.

Hentikan proses `npm start` uji ini dengan `Ctrl+C` sebelum lanjut ke PM2 (langkah berikut).

## A11. Build & jalankan dengan PM2

**Tujuan:** aplikasi berjalan sebagai service production yang otomatis hidup lagi setelah crash/reboot.

```bash
npm run build
pm2 start dist/src/server.js --name portaldata-api
pm2 status
pm2 logs portaldata-api
```

Output log yang diharapkan saat startup:

```text
PortalData API berjalan di http://localhost:3000
Dokumentasi Swagger: http://localhost:3000/api-docs
Environment: production
[Dataset] Berhasil memuat ... dataset dari snapshot.
```

Aktifkan auto-start:

```bash
# Linux:
pm2 startup
pm2 save

# Windows:
# `pm2 startup` tidak terpasang sebagai service bawaan Windows.
# Gunakan Task Scheduler ("At log on"/"At startup") yang menjalankan
# perintah: pm2 resurrect   setelah `pm2 save` pernah dijalankan,
# atau gunakan paket pm2-service-windows / NSSM sesuai kebijakan admin server.
pm2 save
```

Kenapa PM2 penting di sini: proses `dist/src/server.js` memuat snapshot dataset ke memori saat startup dan menyinkronkan ulang dari Kamasuta setiap 60 menit (`src/server.ts`). Proses yang mati/di-restart manual terus-menerus akan kehilangan perilaku berkala tersebut — PM2 menjaga proses tetap hidup.

Perintah operasional harian:

```bash
pm2 status                 # melihat status proses
pm2 logs portaldata-api    # melihat log berjalan
pm2 restart portaldata-api # restart setelah update (lihat A14)
pm2 stop portaldata-api    # menghentikan (hanya untuk pemeliharaan)
```

## A12. Verifikasi berhasil

**Definisi selesai Bagian A:** seluruh checklist di bawah lolos dari mesin server itu sendiri (belum perlu domain publik). Jalankan berurutan:

| # | Perintah uji | Hasil yang diharapkan |
| :--- | :--- | :--- |
| 1 | `curl http://localhost:3000/health` | `{"status":"ok",...}` |
| 2 | `curl http://localhost:3000/` | Nama service PortalData, status `running` |
| 3 | Buka `http://localhost:3000/api-docs` di browser | Halaman Swagger UI tampil |
| 4 | `curl "http://localhost:3000/api/v1/datasets?page=1&perPage=2"` | `meta.total` ±18 ribu, `data` berisi 2 dataset |
| 5 | `curl "http://localhost:3000/api/v1/datasets?search=kesehatan&page=1&perPage=2"` | Hanya dataset yang cocok dengan kata kunci (judul/OPD/sumber data), total > 0 |
| 6 | Ambil satu `slug` dari hasil #5, lalu `curl http://localhost:3000/api/v1/datasets/<slug>` dan `.../<slug>/table` | Detail dataset tampil; `/table` mengembalikan `columns` + `rows` |
| 7 | `curl "http://localhost:3000/api/v1/dashboard/katalog-produk-umkm/products?perPage=2"` | `meta.total` ribuan (hasil seed A8) |
| 8 | `curl "http://localhost:3000/api/v1/dashboard/katalog-produk-umkm/stores?perPage=2"` | `meta.total` > 0 |
| 9 | `curl http://localhost:3000/api/v1/dashboard/katalog-produk-umkm/insights` | Ringkasan statistik katalog |
| 10 | `curl http://localhost:3000/api/v1/publications` | Daftar publikasi berisi data |
| 11 | `curl http://localhost:3000/api/v1/dashboards` | 3 dashboard bawaan dari seed |
| 12 | Login admin (perintah pada A10) | Token akses terbit |

Pengujian tambahan opsional (memanggil service dataset langsung, tidak memerlukan server HTTP menyala, tetapi memerlukan `.env` valid dan snapshot dataset terisi):

```bash
npm run test:search
```

Ekspektasi: keempat pengujian (browsing default, pencarian multi-halaman "kesehatan", filter tahun, kombinasi filter, filter kategori) lolos. Bila pengujian tahun gagal karena snapshot belum mutakhir, jalankan A9 lalu ulangi.

Bila ada nomor yang gagal, jangan lanjut ke A13 — cocokkan gejalanya di A15.

## A13. Opsional: publikasikan ke jaringan / domain

Langkah ini **hanya bila** server memang harus dapat diakses dari jaringan/domain publik. Aplikasi tetap berjalan di `localhost:3000` di belakangnya.

1. **Buka akses port aplikasi** pada firewall server bila akses langsung via IP:port memang dikehendaki:
   - Linux: `sudo ufw allow 3000/tcp` (sesuaikan kebijakan firewall Diskominfo).
   - Windows: buat aturan inbound untuk `node.exe`/port `3000` pada Windows Firewall.
2. **Bila domain + HTTPS tersedia (Linux)**, tempatkan Nginx sebagai reverse proxy di depan PM2. Contoh blok server (sesuaikan nama domain dan sertifikat dengan ketentuan Diskominfo):

   ```nginx
   server {
       listen 80;
       server_name <domain_backend>;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```

3. **Catatan untuk tahap frontend nanti:** CORS saat ini hardcoded hanya untuk origin berikut (`src/app.ts`):
   - `http://localhost:5173`
   - `http://localhost:4173`
   - `https://portaldata-ex.vercel.app`

   Domain frontend resmi yang baru wajib ditambahkan ke daftar tersebut melalui perubahan kode, lalu `npm run build` + `pm2 restart portaldata-api`.

## A14. Operasional rutin & update

Sekali setiap ada rilis/perubahan kode atau data seed:

```bash
git pull
npm ci
npx prisma generate
npx prisma migrate deploy
# hanya bila file data/*.json berubah pada rilis tersebut:
npm run db:seed
npm run build
pm2 restart portaldata-api
pm2 logs portaldata-api
```

Rutin lain yang perlu diingat admin server:

- **Backup wajib:** file `.env` dan database PostgreSQL (`pg_dump portaldata`) secara berkala. Tanpa keduanya, instalasi tidak dapat direplikasi.
- **Refresh dataset manual** (bila tidak ingin menunggu sinkronisasi berkala): `npm run seed-cache`, lalu restart PM2 bila snapshot berubah besar.
- **Pantau log:** `pm2 logs portaldata-api` dan output `[Dataset] Gagal ...` (kegagalan sinkronisasi Kamasuta bersifat non-fatal selama snapshot lama masih ada).

## A15. Troubleshooting

| Gejala | Penyebab paling umum | Perbaikan |
| :--- | :--- | :--- |
| Server langsung berhenti dengan `Invalid environment variables` | Variabel wajib di `.env` kosong/salah format | Cek daftar wajib di B4; perbaiki `.env`, restart |
| `prisma migrate` gagal: `P1001 Can't reach database server` | PostgreSQL belum jalan atau `DATABASE_URL` salah host/port | Jalankan service PostgreSQL; cek `DATABASE_URL`; uji `psql` A4 |
| Migrasi/auth gagal padahal database bisa dihubungi | Password di `DATABASE_URL` mengandung `@ : / # ? %` tanpa URL-encode, atau user belum diberi GRANT | Samakan password dengan A4; encode/pakai password huruf+angka |
| `Cannot find module '.prisma/client'` / tabel tidak ditemukan | Langkah `prisma generate` (A7) terlewat atau migrasi belum jalan | Jalankan berurutan: `npx prisma generate` lalu `npx prisma migrate deploy` |
| `db:seed` error `relation does not exist` | Seed dijalankan sebelum migrasi selesai | Ulangi A7, baru A8 |
| Dataset kosong / total 0 | File `data/datasets-cache.json` hilang atau snapshot kosong dan Kamasuta tidak terjangkau | Pastikan hasil clone utuh; jalankan `npm run seed-cache` (A9) |
| Panggilan Kamasuta selalu 401/502 | Kredensial Kamasuta di `.env` salah, atau server tidak punya akses internet ke `kamasuta.malangkab.go.id` | Perbaiki kredensial; uji dari server: `curl -i https://kamasuta.malangkab.go.id/api` |
| `EADDRINUSE: address already in use` port 3000 | Proses lain (atau `npm start` uji A10) masih memakai port | Hentikan proses lama (`pm2 stop portaldata-api` / tutup terminal uji); pastikan hanya satu instance PM2 |
| Login admin selalu gagal setelah A10 terasa berhasil | JWT secret diganti setelah admin dibuat, atau password salah | JWT tidak perlu diganti setelah login bekerja; gunakan password yang didaftarkan pada A10 |
| Aplikasi jalan di localhost tetapi ditolak antar-origin dari browser frontend | Domain frontend belum masuk whitelist CORS | Tambahkan origin ke `src/app.ts` (A13 butir 3), build ulang, restart PM2 |
| PM2 log menampilkan `Gagal sinkronisasi berkala dataset` berulang | Akses ke Kamasuta terputus sementara | Non-fatal: snapshot lama tetap melayani pencarian; perbaiki jaringan/kredensial, sinkronisasi berkala berikutnya akan pulih |

---

# Bagian B — Referensi Teknis

## B1. Arsitektur BFF

Backend berada di antara browser/frontend dan API hulu Kamasuta:

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer"]
        VueApp["Vue 3 Frontend Application"]
        SwaggerUI["Swagger UI Client<br/>(/api-docs)"]
    end

    subgraph BFFLayer ["PortalData API — Express.js + TypeScript BFF"]
        Router["Express Router & Middleware<br/>(Helmet, CORS, Logger)"]
        CacheStore[("NodeCache Store<br/>(In-Memory TTL)")]
        subgraph Modules ["Feature Modules"]
            DSMod["Dataset Module"]
            ChartMod["Chart Stats Module"]
            DashMod["Dashboard & Katalog UMKM"]
            PubMod["Publication / Infographic"]
        end
        subgraph CoreServices ["Core Services"]
            AuthSvc["Admin Auth (JWT + PostgreSQL)"]
            KamasutaClient["Kamasuta Axios Client<br/>(Auto Token & 401 Retry)"]
            PrismaSvc["Prisma Client<br/>(PostgreSQL via src/lib/prisma.ts)"]
        end
    end

    subgraph UpstreamLayer ["External"]
        KamasutaAPI["API Malang Kab. Satu Data (Kamasuta)<br/>https://kamasuta.malangkab.go.id/api"]
        PG[("PostgreSQL<br/>di server yang sama")]
    end

    VueApp -->|HTTP Requests| Router
    SwaggerUI -->|HTTP Requests| Router
    Router --> Modules
    Modules <-->|Check / Set Cache| CacheStore
    Modules -->|Fetch Raw Data| KamasutaClient
    KamasutaClient -->|Bearer Authenticated HTTPS| KamasutaAPI
    Modules --> PrismaSvc --> PG
```

### Siklus autentikasi Kamasuta & auto-refresh token

Token Kamasuta disimpan di memori server; frontend tidak pernah melihat kredensial Kamasuta.

```mermaid
sequenceDiagram
    autonumber
    actor Client as Frontend / User
    participant Router as Express Route
    participant KClient as Kamasuta Axios Client
    participant Auth as Auth Service
    participant Upstream as API Kamasuta

    Client->>Router: GET /api/v1/datasets
    Router->>KClient: GET /judul-list
    KClient->>Auth: getToken()
    alt Token belum ada / kedaluwarsa (buffer 60 detik)
        Auth->>Upstream: POST /login (email, password dari .env)
        Upstream-->>Auth: 200 OK { token, expires_in }
        Auth-->>KClient: Bearer Token baru
    else Token masih valid
        Auth-->>KClient: Bearer Token aktif
    end
    KClient->>Upstream: GET /judul-list (Authorization: Bearer)
    alt Upstream menolak 401
        Upstream-->>KClient: 401 Unauthorized
        Note over KClient,Auth: Interceptor: invalidate + login ulang + retry 1x secara transparan
        KClient->>Upstream: Ulangi request dengan token baru
    end
    KClient-->>Client: 200 OK JSON (setelah transformasi & cache di service)
```

### Pipeline data dataset

```mermaid
flowchart LR
    A["Request<br/>(query/slug)"] --> B{"Cek NodeCache"}
    B -- "Cache Hit" --> Z["Kirim Respons JSON"]
    B -- "Cache Miss" --> C{"Cek RAM pool<br/>lalu snapshot disk<br/>data/datasets-cache.json"}
    C -- "Ada" --> F["Filter in-memory<br/>(judul, OPD, sumber data, tahun, kategoriId)<br/>+ sort + pagination"]
    C -- "Tidak ada" --> D["Tarikan paralel ke Kamasuta<br/>(batch 5000)"]
    D --> F
    F --> G["Simpan ke NodeCache (TTL sesuai jenis data)"]
    G --> Z
```

Kunci desainnya: endpoint `/judul-list` Kamasuta tidak menyediakan pencarian sisi-server, sehingga pencarian lintas ±18 ribu dataset dilakukan **in-memory** terhadap pool yang dimuat dari snapshot disk saat startup (`preloadDatasets()`), disegarkan di latar belakang dari Kamasuta, dan dijadwalkan ulang tiap 60 menit selama proses server hidup. Detail dataset, tabel, dan statistik chart tetap mengambil data nilai per-judul langsung dari Kamasuta melalui slug→ID.

## B2. Struktur folder

```text
portaldata-api/
├── .env.example                    # template konfigurasi (isi yang asli hanya di server, di .env)
├── api/
│   └── index.ts                    # entry point serverless (alternatif Vercel, lihat B8)
├── data/
│   ├── datasets-cache.json         # snapshot seluruh dataset (Tier-2 cache, hasil seed-cache)
│   ├── kategori-cache.json         # snapshot kategori/jenis data
│   ├── publications.json           # bahan seed tabel publications
│   ├── umkm-products.json          # bahan seed tabel umkm_products
│   └── umkm-stores.json            # bahan seed tabel umkm_stores
├── prisma/
│   ├── schema.prisma               # 8 model: UmkmStore, UmkmProduct, Publication,
│   │                               # Infographic, InfographicImage, AdminUser, Dashboard, PageView
│   ├── migrations/                 # riwayat migrasi SQL (dijalankan migrate deploy)
│   ├── seed.ts                     # entry seed utama (npm run db:seed)
│   └── seeds/                      # publication.seed.ts (dipakai db:seed & db:seed-publications), umkm.seed.ts, dashboard.seed.ts
├── query_sql/                      # SQL legacy UMKM — JANGAN dijalankan (berisi DROP/TRUNCATE)
├── static/                         # aset statis yang disajikan di /static (termasuk uploads/)
└── src/
    ├── app.ts                      # konfigurasi Express, CORS, mounting semua router, /health, /api-docs
    ├── server.ts                   # entry server mandiri: listen + preload + sync berkala 60 menit
    ├── config/
    │   ├── env.ts                  # validasi Zod environment variables (fail-fast)
    │   └── cache.ts                # instance NodeCache + konstanta TTL
    ├── docs/swagger.ts             # spesifikasi OpenAPI 3.0 (swagger-jsdoc)
    ├── lib/prisma.ts               # singleton PrismaClient
    ├── middleware/                 # asyncHandler, errorHandler, requestLogger, upload (multer)
    ├── modules/
    │   ├── admin-auth/             # autentikasi admin: register/login/refresh/me (JWT + bcrypt)
    │   ├── analytics/              # pencatatan page views (track, stats)
    │   ├── auth/                   # login & token Kamasuta (sisi server)
    │   ├── chart/                  # statistik agregat dataset untuk grafik dashboard
    │   ├── dashboard/              # daftar dashboard, summary, katalog UMKM (products/stores/insights)
    │   ├── dashboard-management/   # CRUD dashboard eksternal + upload gambar (admin)
    │   ├── dataset/                # daftar/detail/table dataset + kategori
    │   ├── infographic/            # CRUD infografis + gambar (disimpan sebagai ByteA di DB)
    │   ├── kamasuta/               # axios client + tipe respons upstream
    │   ├── metadata/               # modul metadata per dataset (DORMANT, lihat B3)
    │   ├── publication/            # daftar publikasi
    │   ├── visualization/          # pembangun opsi ECharts (DORMANT, lihat B3)
    │   └── ...                     # controller/service/types per modul mengikuti pola yang sama
    ├── scripts/
    │   ├── seed-cache.ts           # unduh seluruh dataset Kamasuta ke snapshot lokal
    │   └── verify-search.ts        # pengujian otomatis pencarian & pagination
    └── utils/                      # response, slugify, image
```

## B3. Tabel endpoint aktual

Mounting aktual ditentukan oleh `src/app.ts`. Dokumentasi interaktif selalu tersedia di `/api-docs` (spesifikasi JSON di `/api-docs.json`).

| Method | Endpoint | Keterangan | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Info service dasar | — |
| `GET` | `/health` | Health-check + environment | — |
| `GET` | `/api-docs`, `/api-docs.json` | Swagger UI & spesifikasi OpenAPI | — |
| `GET` | `/api/v1/datasets` | Daftar dataset. Query: `page`, `perPage` (maks 100), `search`, `opd`, `tahun`, `kategoriId`, `sort` (`latest`/`oldest`/`az`/`za`) | — |
| `GET` | `/api/v1/datasets/categories` | Daftar kategori (jenis data) | — |
| `GET` | `/api/v1/datasets/:slug` | Detail satu dataset berdasarkan slug | — |
| `GET` | `/api/v1/datasets/:slug/table` | Nilai dataset sebagai tabel generik (`columns` + `rows`) | — |
| `GET` | `/api/v1/charts/summary` | Ringkasan statistik dataset | — |
| `GET` | `/api/v1/charts/by-category` | Dataset per kategori | — |
| `GET` | `/api/v1/charts/by-year` | Dataset per tahun | — |
| `GET` | `/api/v1/charts/top-opd` | OPD dengan dataset terbanyak | — |
| `GET` | `/api/v1/charts/years` | Daftar tahun tersedia | — |
| `GET` | `/api/v1/charts/sources` (alias `/by-source`) | Dataset per sumber data | — |
| `GET` | `/api/v1/charts/narrative` | Narasi/ringkasan statistik | — |
| `GET` | `/api/v1/publications` | Daftar publikasi (dari tabel `publications`) | — |
| `GET` | `/api/v1/dashboard` | Daftar dashboard custom (placeholder statis) | — |
| `GET` | `/api/v1/dashboard/summary` | Ringkasan untuk beranda | — |
| `GET` | `/api/v1/dashboard/latest-datasets` | Dataset terbaru | — |
| `GET` | `/api/v1/dashboard/katalog-produk-umkm/products` | Katalog produk UMKM. Query: `page`, `perPage`, `search`, `marketplace`, `sort` | — |
| `GET` | `/api/v1/dashboard/katalog-produk-umkm/stores` | Katalog toko UMKM. Query: `page`, `perPage`, `search`, `marketplace`, `sort` | — |
| `GET` | `/api/v1/dashboard/katalog-produk-umkm/insights` | Agregat katalog (total, rating rata-rata, harga rata-rata, sebaran harga/rating, produk terlaris) | — |
| `GET` | `/api/v1/dashboards` | Daftar dashboard eksternal (dari tabel `dashboards`) | — |
| `GET` | `/api/v1/dashboards/:id` | Detail satu dashboard | — |
| `POST` | `/api/v1/dashboards` | Buat dashboard | Admin |
| `POST` | `/api/v1/dashboards/upload` | Upload gambar dashboard (multipart, field `image`) | Admin |
| `PUT` | `/api/v1/dashboards/:id` | Ubah dashboard | Admin |
| `PATCH` | `/api/v1/dashboards/:id/status` | Aktif/nonaktif dashboard | Admin |
| `DELETE` | `/api/v1/dashboards/:id` | Hapus dashboard | Admin |
| `GET` | `/api/v1/infographics` | Daftar infografis (query publikasi/kategori sesuai implementasi) | — |
| `GET` | `/api/v1/infographics/:id` | Detail infografis | — |
| `POST` | `/api/v1/infographics` | Buat infografis | Admin |
| `PUT` | `/api/v1/infographics/:id` | Ubah infografis | Admin |
| `DELETE` | `/api/v1/infographics/:id` | Hapus infografis | Admin |
| `POST` | `/api/v1/infographics/images` | Upload gambar infografis (disimpan di DB sebagai ByteA) | Admin |
| `GET` | `/api/v1/infographics/images/:id` | Ambil gambar infografis dari DB | — |
| `DELETE` | `/api/v1/infographics/images` | Hapus gambar infografis | Admin |
| `POST` | `/api/v1/admin/auth/register` | Daftarkan admin (**terbuka — lihat B7**) | — |
| `POST` | `/api/v1/admin/auth/login` | Login admin, terbitkan token access/refresh | — |
| `POST` | `/api/v1/admin/auth/logout` | Logout admin | — |
| `POST` | `/api/v1/admin/auth/refresh` | Terbitkan access token baru dari refresh token | — |
| `GET` | `/api/v1/admin/auth/me` | Profil admin yang sedang login | Admin |
| `GET` | `/api/v1/admin/auth/protected` | Contoh endpoint terproteksi | Admin |
| `POST` | `/api/v1/analytics/track` | Catat page view (path, referrer, user-agent) | — |
| `GET` | `/api/v1/analytics/stats` | Statistik page views | — |
| `GET` | `/api/v1/analytics/path/:path` | Jumlah view untuk satu path | — |

> [!WARNING]
> **Modul dormant (jangan dijanjikan ke frontend):** kode `src/modules/metadata/` dan `src/modules/visualization/` masih ada, tetapi sub-route `GET /api/v1/datasets/:slug/metadata` dan `GET /api/v1/datasets/:slug/chart` **sudah dinonaktifkan** (di-comment pada `dataset.routes.ts`). Visualisasi yang aktif saat ini adalah endpoint statistik `/api/v1/charts/*`. Mengaktifkan kembali kedua modul tersebut adalah pekerjaan kode terpisah.

## B4. Environment variables

Sumber kebenaran: `src/config/env.ts` (validasi Zod, proses keluar bila wajib tidak terpenuhi).

| Variabel | Wajib | Keterangan |
| :--- | :--- | :--- |
| `PORT` | Tidak (default `3000`) | Port HTTP aplikasi |
| `NODE_ENV` | Tidak (default `development`) | `development` / `production` / `test`. Di server Diskominfo isi `production` |
| `KAMASUTA_BASE_URL` | **Ya** | URL API Kamasuta, mis. `https://kamasuta.malangkab.go.id/api` |
| `KAMASUTA_EMAIL` | **Ya** | Kredensial server-side, tidak pernah terekspos ke frontend |
| `KAMASUTA_PASSWORD` | **Ya** | Idem |
| `DATABASE_URL` | **Ya** | String koneksi PostgreSQL yang dibaca Prisma & aplikasi. Tulis eksplisit; password berkarakter khusus wajib URL-encode |
| `JWT_ACCESS_SECRET` | Opsional di skema, **wajib diisi di production** | Kosong berarti memakai fallback hardcoded yang tidak aman (lihat B7) |
| `JWT_REFRESH_SECRET` | Opsional di skema, **wajib diisi di production** | Sama seperti di atas; harus berbeda dari access secret |

Variabel `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` pada `.env.example` hanya referensi bantu menyusun `DATABASE_URL`; aplikasi tidak membacanya secara terpisah.

## B5. Scripts

Sumber kebenaran: `package.json`.

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Mode development dengan hot-reload (`nodemon` + `ts-node` menjalankan `src/server.ts`) |
| `npm run build` | Kompilasi TypeScript ke `dist/` |
| `npm start` | Menjalankan hasil build (`node dist/src/server.js`) — untuk uji sesaat; production memakai PM2 (A11) |
| `npm run lint` | ESLint atas `src/` |
| `npx prisma generate` | Generate Prisma Client (prasyarat menjalankan aplikasi & seed) |
| `npx prisma migrate deploy` | Jalankan semua migrasi ke database (jalur production) |
| `npm run db:seed` | Seed publications + UMKM + dashboards dari `data/*.json` |
| `npm run db:seed-publications` | Seed publications saja (memakai `prisma/seeds/publication.seed.ts` yang sama dengan `db:seed`) |
| `npm run seed-cache` | Unduh seluruh dataset dari Kamasuta ke snapshot `data/datasets-cache.json` (+ kategori) |
| `npm run test:search` | Pengujian otomatis pencarian/pagination dataset (tanpa perlu server HTTP menyala) |
| `npm run vercel-build` | Build khusus Vercel (`prisma generate` + build) — tidak dipakai pada panduan server ini |

## B6. Format respons & penanganan error

Semua respons API mengikuti struktur seragam:

```json
{ "success": true, "data": { "...": "..." }, "meta": { "total": 120, "page": 1, "perPage": 20, "totalPages": 6 } }
```

```json
{ "success": false, "message": "Dataset tidak ditemukan" }
```

- Kesalahan validasi (Zod) dikembalikan sebagai `400` beserta detail field.
- Kegagalan upstream Kamasuta dipetakan antara lain menjadi `502`.
- Route yang tidak terdaftar mengembalikan `404` dengan pesan `Endpoint tidak ditemukan`.
- Stack trace internal disembunyikan pada `NODE_ENV=production`.

## B7. Keamanan & keterbatasan yang harus diketahui

1. **Endpoint register admin terbuka.** `POST /api/v1/admin/auth/register` tidak dilindungi autentikasi (memungkinkan pembuatan admin pertama). Siapa pun yang menjangkau server sebelum admin pertama dibuat dapat membuat akun admin. Mitigasinya pada operasional panduan ini adalah **urutan langkah** (A10 sebelum publikasi, A13). Menutup endpoint ini setelah admin pertama ada adalah pekerjaan kode lanjutan, bukan bagian panduan.
2. **Fallback JWT hardcoded.** Jika `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` kosong, kode memakai nilai default yang tertulis di source (`src/modules/admin-auth/admin-auth.service.ts`). Wajib diisi nilai acak berbeda per instalasi (A5).
3. **CORS hardcoded.** Hanya tiga origin yang diizinkan (localhost:5173, localhost:4173, `portaldata-ex.vercel.app`) dengan `credentials: true`. Domain frontend baru memerlukan perubahan kode + rebuild (A13).
4. **Koneksi HTTPS ke Kamasuta** memakai `rejectUnauthorized: false` (`auth.service.ts`, `kamasuta.client.ts`) untuk menyesuaikan rantai sertifikat upstream pemerintah. Nilai kredensial tetap hanya berada di sisi server.
5. **Cache dataset per-proses.** Pool ±18 ribu dataset hidup di memori proses; sinkronisasi berkala 60 menit hanya berjalan selama proses server hidup. Jalankan PM2 sebagai **satu** instance `portaldata-api` (bukan cluster) agar perilaku cache & jadwal sinkronisasi konsisten.
6. **Dua mekanisme penyimpanan gambar berbeda:** gambar dashboard eksternal diunggah ke filesystem lokal `static/uploads/` dan disajikan dari `/static` (persisten di server Diskominfo, hilang bila folder itu tidak ikut dibackup/dipindah), sedangkan gambar infografis disimpan sebagai `ByteA` di tabel `infographic_images` PostgreSQL.

## B8. Catatan deployment Vercel (alternatif, bukan jalur panduan ini)

Repository ini secara historis juga dapat dideploy sebagai fungsi serverless Vercel (`api/index.ts` + `vercel.json`, script `vercel-build`). Jalur tersebut **bukan** jalur operasional pada panduan ini karena target deployment adalah server Diskominfo. Konsekuensi utamanya bila suatu saat dipilih: PostgreSQL harus berupa layanan eksternal yang dapat dijangkau dari internet (`DATABASE_URL` managed), migrasi dan seed tetap dijalankan **sekali dari luar** Vercel (tidak ada cron pre-load/sinkronisasi 60 menit yang berjalan terus-menerus pada serverless), dan upload berbasis filesystem lokal menjadi ephemeral. Keputusan apa pun mengenai Vercel memerlukan panduan tersendiri.

---

<p align="center">
  <b>PortalData Kabupaten Malang</b> &bull; Backend API (BFF) dengan Express.js, TypeScript, Prisma, dan PostgreSQL — dijamu di server Diskominfo.
</p>
