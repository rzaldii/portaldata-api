# PRD Backend --- PortalData Kabupaten Malang

## 1. Informasi Proyek

**Nama Proyek:** PortalData Kabupaten Malang\
**Backend:** Express.js + TypeScript\
**Frontend:** Vue 3 + TypeScript (project terpisah)\
**Sumber Data Utama:** API Malang Kab. Satu Data (Kamasuta)

Backend ini berfungsi sebagai **Backend for Frontend (BFF)** yang
menghubungkan frontend PortalData dengan API Kamasuta. Backend bertugas
mengelola autentikasi API, mengambil data, melakukan transformasi,
menyediakan metadata, serta menyiapkan data visualisasi.

------------------------------------------------------------------------

# 2. Tujuan Sistem

Membangun backend PortalData yang:

-   Mengambil seluruh dataset publik dari API Kamasuta.
-   Menyediakan API yang lebih sederhana dan terstruktur untuk frontend.
-   Menyembunyikan proses autentikasi Kamasuta dari pengguna.
-   Mengubah format data Kamasuta menjadi format yang mudah digunakan
    frontend.
-   Mendukung tabel dinamis, metadata, export, dan visualisasi data.
-   Memiliki dokumentasi API menggunakan Swagger.

------------------------------------------------------------------------

# 3. Arsitektur Sistem

    Vue Frontend
          |
          |
    PortalData API
          |
          |
    Express.js + TypeScript Backend
          |
          |
    ------------------------------
    |             |              |
    Dataset   Metadata      Visualization
    Service   Builder       Service
          |
          |
    Kamasuta API

------------------------------------------------------------------------

# 4. Teknologi Backend

Gunakan:

-   Node.js
-   Express.js
-   TypeScript
-   Axios
-   Swagger
-   Zod Validation
-   Node Cache
-   CORS
-   Helmet

Struktur backend menggunakan pendekatan **Feature Based Architecture**.

------------------------------------------------------------------------

# 5. Struktur Folder Backend

    src/

    ├── modules/

    │   ├── auth/
    │   │
    │   ├── kamasuta/
    │   │
    │   ├── dataset/
    │   │
    │   ├── metadata/
    │   │
    │   ├── visualization/
    │   │
    │   └── dashboard/

    ├── middleware/

    ├── config/

    ├── utils/

    ├── docs/

    └── server.ts

------------------------------------------------------------------------

# 6. Integrasi API Kamasuta

Base URL:

    https://kamasuta.malangkab.go.id/api

Semua endpoint Kamasuta membutuhkan Bearer Token.

## Authentication

Endpoint:

    POST /login

Flow:

1.  Backend melakukan login menggunakan username dan password.
2.  Mendapatkan access token.
3.  Token disimpan pada backend.
4.  Semua request ke Kamasuta menggunakan token tersebut.

Username dan password tidak boleh berada di frontend.

------------------------------------------------------------------------

# 7. Modul Dataset

## Dataset List

Endpoint internal:

    GET /api/v1/datasets

Fungsi:

-   Mengambil daftar seluruh dataset.
-   Mendukung pagination.
-   Mendukung filter OPD.
-   Mendukung pencarian dan filter tahun melalui proses backend.

Sumber:

    GET /api/judul-list

Response harus berisi:

-   id dataset
-   slug
-   judul
-   tahun
-   sumber data
-   OPD
-   informasi pagination

------------------------------------------------------------------------

## Dataset Detail

Endpoint:

    GET /api/v1/datasets/:slug

Mengambil:

-   informasi dataset
-   judul
-   tahun
-   OPD
-   sumber data
-   metadata indikator

Sumber:

    GET /api/judul/{id}

------------------------------------------------------------------------

## Dataset Table

Endpoint:

    GET /api/v1/datasets/:slug/table

Fungsi:

Mengubah format data Kamasuta menjadi tabel generic.

Contoh:

Kamasuta:

    parameter
    nilai

Diubah menjadi:

    columns
    rows

Agar dapat digunakan oleh komponen tabel frontend.

Sumber:

    GET /api/nilai-per-judul/{id}

------------------------------------------------------------------------

# 8. Modul Metadata

Endpoint:

    GET /api/v1/datasets/:slug/metadata

Metadata dibuat berdasarkan gabungan:

-   informasi dataset;
-   indikator;
-   sumber data;
-   parameter.

Sumber:

    GET /api/indikator/{tahun}

    GET /api/sumber-data

    GET /api/parameter

Jika informasi tidak tersedia, tampilkan status:

    Tidak tersedia pada sumber data

Jangan membuat data yang tidak berasal dari sumber.

------------------------------------------------------------------------

# 9. Modul Visualisasi

Endpoint:

    GET /api/v1/datasets/:slug/chart

Backend bertugas menyiapkan format data untuk Apache ECharts.

Jenis chart dapat berupa:

-   bar chart
-   line chart
-   pie chart
-   ranking chart

Backend tidak membuat tampilan chart, hanya menyediakan konfigurasi
data.

------------------------------------------------------------------------

# 10. Modul Dashboard

Dashboard bersifat custom sesuai kebutuhan supervisor.

Contoh:

-   Dashboard SPM
-   Dashboard Harga Komoditas
-   Dashboard Sebaran UMKM

Dashboard tidak dibuat sebagai visualisasi universal untuk seluruh
dataset.

------------------------------------------------------------------------

# 11. Cache Strategy

Karena API Kamasuta memiliki rate limit, backend harus menggunakan
cache.

Rekomendasi:

  Data             Cache
  ---------------- ----------
  Dataset list     5 menit
  Detail dataset   30 menit
  Metadata         24 jam
  Indikator        24 jam
  Sumber data      24 jam

Gunakan Node Cache terlebih dahulu.

------------------------------------------------------------------------

# 12. Dokumentasi API

Gunakan Swagger.

URL:

    /api-docs

Minimal mendokumentasikan:

    GET /health

    GET /api/v1/datasets

    GET /api/v1/datasets/:slug

    GET /api/v1/datasets/:slug/table

    GET /api/v1/datasets/:slug/chart

    GET /api/v1/datasets/:slug/metadata

------------------------------------------------------------------------

# 13. Prinsip Development

-   Gunakan clean code.
-   Pisahkan controller, service, provider, dan mapper.
-   Jangan melakukan request Kamasuta langsung dari frontend.
-   Jangan menyimpan credential di source code.
-   Gunakan environment variable.
-   Semua error harus memiliki response yang jelas.
-   Semua endpoint harus dapat diuji melalui Swagger/Postman.

------------------------------------------------------------------------

# 14. Prioritas Implementasi

Urutan pengerjaan:

1.  Setup Express + TypeScript.
2.  Setup Swagger.
3.  Setup konfigurasi environment.
4.  Implementasi login Kamasuta.
5.  Implementasi Kamasuta client.
6.  Dataset list API.
7.  Dataset detail API.
8.  Dataset table API.
9.  Metadata API.
10. Chart API.
11. Integrasi frontend.
