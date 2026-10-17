# 🌐 PortalData Kabupaten Malang — Backend API (BFF)

[![Node.js Version](https://img.shields.io/badge/Node.js-20.x-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Express.js](https://img.shields.io/badge/Express.js-4.19-000000?logo=express&logoColor=white)](https://expressjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Swagger](https://img.shields.io/badge/Swagger-OpenAPI%203.0-85EA2D?logo=swagger&logoColor=black)](http://localhost:3000/api-docs)
[![Vercel Deployment](https://img.shields.io/badge/Deployment-Vercel%20Serverless-black?logo=vercel&logoColor=white)](https://vercel.com)

Backend API ini dikembangkan sebagai layer **Backend for Frontend (BFF)** untuk aplikasi **PortalData Kabupaten Malang**. Sistem ini berfungsi menjembatani frontend (berbasis Vue 3 + TypeScript) dengan penyedia data utama daerah, yaitu **API Malang Kab. Satu Data (Kamasuta)**.

---

## 📑 Daftar Isi

- [1. Ringkasan & Latar Belakang (BFF Pattern)](#1-ringkasan--latar-belakang-bff-pattern)
- [2. Arsitektur Sistem & Diagram Alur](#2-arsitektur-sistem--diagram-alur)
  - [2.1 Arsitektur Tingkat Tinggi BFF](#21-arsitektur-tingkat-tinggi-bff)
  - [2.2 Siklus Autentikasi Kamasuta & Auto-Refresh Token](#22-siklus-autentikasi-kamasuta--auto-refresh-token)
  - [2.3 Pipeline Pengambilan & Transformasi Data](#23-pipeline-pengambilan--transformasi-data)
- [3. Teknologi & Dependencies](#3-teknologi--dependencies)
  - [3.1 Daftar Package & Alasan Pemilihannya](#31-daftar-package--alasan-pemilihannya)
- [4. Struktur Folder & Bedah Setiap File](#4-struktur-folder--bedah-setiap-file)
  - [4.1 Pohon Direktori](#41-pohon-direktori)
  - [4.2 Root Configuration Files](#42-root-configuration-files)
  - [4.3 Entry Point Serverless (Vercel)](#43-entry-point-serverless-vercel)
  - [4.4 Core Application (`src/`)](#44-core-application-src)
  - [4.5 Konfigurasi (`src/config/`)](#45-konfigurasi-srcconfig)
  - [4.6 Middleware (`src/middleware/`)](#46-middleware-srcmiddleware)
  - [4.7 Utility (`src/utils/`)](#47-utility-srcutils)
  - [4.8 Dokumentasi OpenAPI (`src/docs/`)](#48-dokumentasi-openapi-srcdocs)
  - [4.9 Modul Fitur (`src/modules/`)](#49-modul-fitur-srcmodules)
- [5. Alur Kerja & Mekanisme Backend](#5-alur-kerja--mekanisme-backend)
  - [5.1 Validasi Lingkungan Saat Startup (Fail-Fast)](#51-validasi-lingkungan-saat-startup-fail-fast)
  - [5.2 Autentikasi Terpusat & Token Refresh Transparan](#52-autentikasi-terpusat--token-refresh-transparan)
  - [5.3 Strategi Caching & Mitigasi Rate Limit](#53-strategi-caching--mitigasi-rate-limit)
  - [5.4 Transformasi Tabel Generic (Columns & Rows)](#54-transformasi-tabel-generic-columns--rows)
  - [5.5 Mesin Visualisasi Data (Auto-Detect ECharts Spec)](#55-mesin-visualisasi-data-auto-detect-echarts-spec)
  - [5.6 Penanganan Error & Normalisasi Respons](#56-penanganan-error--normalisasi-respons)
- [6. Dokumentasi Endpoint API](#6-dokumentasi-endpoint-api)
- [7. Panduan Instalasi & Penggunaan](#7-panduan-instalasi--penggunaan)
  - [7.1 Prasyarat Sistem](#71-prasyarat-sistem)
  - [7.2 Kloning & Pemasangan Dependencies](#72-kloning--pemasangan-dependencies)
  - [7.3 Konfigurasi Environment Variables](#73-konfigurasi-environment-variables)
  - [7.4 Menjalankan Mode Development](#74-menjalankan-mode-development)
  - [7.5 Kompilasi & Menjalankan Mode Production](#75-kompilasi--menjalankan-mode-production)
  - [7.6 Pemeriksaan Kualitas Kode (Linting)](#76-pemeriksaan-kualitas-kode-linting)
  - [7.7 Deployment ke Vercel Serverless](#77-deployment-ke-vercel-serverless)
- [8. Keamanan & Catatan Operasional](#8-keamanan--catatan-operasional)

---

## 1. Ringkasan & Latar Belakang (BFF Pattern)

Aplikasi PortalData membutuhkan konsumsi dataset terbuka pemerintah Kabupaten Malang yang dikelola oleh sistem **Kamasuta** (`https://kamasuta.malangkab.go.id/api`). Menghubungkan client/frontend secara langsung ke API Kamasuta memiliki beberapa kendala kritis:

1. **Keamanan Kredensial:** API Kamasuta mensyaratkan Bearer Token dari endpoint `POST /login` yang memerlukan akun administratif (email dan password). Kredensial ini **tidak boleh terekspos** di browser/frontend pengguna.
2. **Struktur Data Mentah:** Struktur data Kamasuta mengembalikan data nilai per judul dalam format pasangan parameter-nilai mentah (`parameter`, `nilai`, `satuan`) yang sulit langsung dikonsumsi komponen tabel dinamis atau grafik interaktif.
3. **Keterbatasan Rate Limit Upstream:** Mengakses API Kamasuta secara massal dan berulang untuk tiap pengguna dapat memicu pembatasan kuota (rate limiting) atau kegagalan jaringan.
4. **Perbedaan Fitur Query:** Pencarian kata kunci dan filter spesifik (tahun, OPD) perlu dinormalisasi agar memudahkan pencarian dataset oleh publik.

Oleh karena itu, backend ini menerapkan pola **Backend for Frontend (BFF)**:
- Mengelola autentikasi Kamasuta secara otomatis di sisi server.
- Menyediakan lapisan *in-memory cache* untuk menjaga performa dan reliabilitas.
- Mentransformasi data mentah menjadi struktur tabel generik (`columns` dan `rows`).
- Menghasilkan opsi konfigurasi visualisasi siap render untuk **Apache ECharts**.
- Menyeragamkan respons error dan status code.

---

## 2. Arsitektur Sistem & Diagram Alur

### 2.1 Arsitektur Tingkat Tinggi BFF

Backend memposisikan dirinya di antara klien (browser) dan API hulu (Kamasuta):

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer"]
        VueApp["Vue 3 Frontend Application<br/>(portaldata-ex.vercel.app / localhost:5173)"]
        SwaggerUI["Swagger UI Client<br/>(/api-docs)"]
    end

    subgraph BFFLayer ["PortalData API — Express.js + TypeScript BFF"]
        Router["Express Router & Middleware<br/>(CORS, Helmet, Morgan, Logger)"]
        CacheStore[("NodeCache Store<br/>(In-Memory TTL)")]
        
        subgraph Modules ["Feature Modules"]
            DSMod["Dataset Module<br/>(List, Detail, Table)"]
            MetaMod["Metadata Module<br/>(Indikator, Sumber, Param)"]
            VisMod["Visualization Module<br/>(ECharts Builder)"]
            DashMod["Dashboard Module<br/>(SPM, Harga, UMKM)"]
        end

        subgraph CoreServices ["Core Services"]
            AuthSvc["Auth Service<br/>(In-Memory Token & Expiry)"]
            KamasutaClient["Kamasuta Axios Client<br/>(Auto Token Injection & 401 Retry)"]
        end
    end

    subgraph UpstreamLayer ["External Upstream Provider"]
        KamasutaAPI["API Malang Kab. Satu Data (Kamasuta)<br/>https://kamasuta.malangkab.go.id/api"]
    end

    VueApp -->|HTTP Requests| Router
    SwaggerUI -->|HTTP Requests| Router

    Router --> Modules
    Modules <-->|Check / Set Cache| CacheStore
    Modules -->|Fetch Raw Data| KamasutaClient
    KamasutaClient <-->|Token Check & Refresh| AuthSvc
    KamasutaClient -->|Bearer Authenticated HTTPS| KamasutaAPI
```

---

### 2.2 Siklus Autentikasi Kamasuta & Auto-Refresh Token

Token autentikasi disimpan di memori backend dan ditangani dengan siklus hidup otomatis tanpa memerlukan intervensi manual dari pengguna frontend:

```mermaid
sequenceDiagram
    autonumber
    actor Client as Frontend / User
    participant Router as Express Route
    participant Service as Dataset/Chart Service
    participant KClient as Kamasuta Axios Client
    participant Auth as Auth Service
    participant Upstream as API Kamasuta

    Client->>Router: GET /api/v1/datasets
    Router->>Service: getDatasetList(query)
    Service->>KClient: GET /judul-list
    KClient->>Auth: getToken()

    alt Token belum ada atau kedaluwarsa (<= 60 detik)
        Auth->>Upstream: POST /login (email, password dari .env)
        Upstream-->>Auth: 200 OK { token, expires_in }
        Auth-->>Auth: Simpan token & hitung expiresAt di memori
        Auth-->>KClient: Kembalikan Bearer Token baru
    else Token masih valid
        Auth-->>KClient: Kembalikan Bearer Token aktif
    end

    KClient->>Upstream: GET /judul-list (Header Authorization: Bearer <token>)
    
    alt Jika Upstream Menolak (401 Unauthorized)
        Upstream-->>KClient: 401 Unauthorized
        Note over KClient,Auth: Response Interceptor mendeteksi 401
        KClient->>Auth: invalidateToken()
        KClient->>Auth: login() & getToken()
        Auth->>Upstream: POST /login
        Upstream-->>Auth: Token Baru
        KClient->>Upstream: Ulangi Request Sebelumnya (Retry dengan Token Baru)
        Upstream-->>KClient: 200 OK (Data Response)
    else Upstream Sukses (200 OK)
        Upstream-->>KClient: 200 OK (Data Response)
    end

    KClient-->>Service: Raw Response Data
    Service-->>Router: Formatted & Cached Data
    Router-->>Client: 200 OK JSON Response
```

---

### 2.3 Pipeline Pengambilan & Transformasi Data

Data mentah dari Kamasuta tidak langsung diteruskan, melainkan diolah melalui pipeline mapper khusus:

```mermaid
flowchart LR
    A["Request Masuk<br/>(Query / Slug)"] --> B{"Cek NodeCache"}
    
    B -- "Cache Hit" --> Z["Kirim Respons JSON Langsung"]
    
    B -- "Cache Miss" --> C["Request ke Kamasuta Client"]
    C --> D["Terima Raw JSON Upstream"]
    
    D --> E{"Pilih Modul"}
    
    E -- "Dataset List" --> F1["Filter Pencarian (Judul, OPD, Tahun)<br/>+ Penyesuaian Pagination Meta"]
    E -- "Table" --> F2["Ekstraksi Kolom Unik<br/>+ Bentuk Rows Key-Value Generik"]
    E -- "Chart" --> F3["Analisis Karakteristik Data<br/>+ Generate ECharts Option (Bar/Line/Pie/Rank)"]
    E -- "Metadata" --> F4["Gabungkan Kolom, Indikator,<br/>Parameter, & Sumber Data"]
    
    F1 --> G["Simpan ke NodeCache (Sesuai TTL)"]
    F2 --> G
    F3 --> G
    F4 --> G
    
    G --> Z
```

---

## 3. Teknologi & Dependencies

Aplikasi ini dibangun menggunakan ekosistem modern Node.js dengan penekanan pada stabilitas, keamanan, efisiensi memori, dan kemudahan pemeliharaan (*clean architecture*).

### 3.1 Daftar Package & Alasan Pemilihannya

#### Core Runtime & Framework
| Package | Versi | Kategori | Alasan Penggunaan |
| :--- | :--- | :--- | :--- |
| **Node.js** | `20.x` | Runtime Engine | Versi Long Term Support (LTS) aktif dengan performa tinggi, stabilitas mesin V8, dan dukungan modul ECMAScript modern. |
| **Express.js** | `^4.19.2` | Web Framework | Framework HTTP standar industri yang ringan, fleksibel, mudah dikonfigurasi middleware-nya, dan kompatibel untuk serverless (Vercel). |
| **TypeScript** | `^5.5.3` | Language / Tooling | Mencegah runtime errors, menyediakan *type safety* ketat saat memetakan respons data pihak ketiga yang kompleks, serta mempercepat proses refactoring. |

#### HTTP Client & Komunikasi
| Package | Versi | Kategori | Alasan Penggunaan |
| :--- | :--- | :--- | :--- |
| **Axios** | `^1.7.2` | HTTP Client | Mendukung konfigurasi request dan response *interceptors* yang sangat krusial untuk otomatisasi injeksi token Bearer dan auto-refresh token saat respons 401. |

#### Validasi & Keamanan
| Package | Versi | Kategori | Alasan Penggunaan |
| :--- | :--- | :--- | :--- |
| **Zod** | `^3.23.8` | Schema Validation | Memvalidasi seluruh environment variables pada saat server pertama kali dihidupkan (fail-fast principle) agar server tidak berjalan dalam keadaan konfigurasi cacat. |
| **Helmet** | `^7.1.0` | HTTP Security Headers | Memproteksi aplikasi dari kerentanan umum web (XSS, clickjacking, sniffing) dengan menetapkan header keamanan HTTP yang tepat. |
| **CORS** | `^2.8.5` | Access Control | Mengatur whitelist origin yang diizinkan mengakses backend (misal: `http://localhost:5173` saat lokal dan `https://portaldata-ex.vercel.app` saat live). |
| **Dotenv** | `^16.4.5` | Environment Config | Memuat konfigurasi sensitif dari file `.env` ke dalam `process.env` tanpa menyimpan rahasia di dalam kode sumber. |

#### Caching & Monitoring
| Package | Versi | Kategori | Alasan Penggunaan |
| :--- | :--- | :--- | :--- |
| **Node-Cache** | `^5.1.2` | In-Memory Cache | Solusi *caching in-memory* ringan tanpa dependensi database eksternal (seperti Redis) untuk meredam pemanggilan berulang ke API Kamasuta dan mengatasi rate limiting. |
| **Morgan** | `^1.10.0` | HTTP Logger | Mencatat setiap request yang masuk ke konsol (method, route, status code, latency) untuk mempermudah audit dan debugging saat pengembangan. |

#### Dokumentasi API
| Package | Versi | Kategori | Alasan Penggunaan |
| :--- | :--- | :--- | :--- |
| **Swagger UI Express** | `^5.0.1` | API Documentation UI | Menyajikan antarmuka web interaktif untuk membaca dokumentasi dan mencoba endpoint API secara langsung melalui browser di `/api-docs`. |
| **Swagger JSDoc** | `^6.2.8` | OpenAPI Generator | Mengompilasi anotasi JSDoc berbasis standar OpenAPI 3.0 menjadi spesifikasi OpenAPI JSON yang dinamis. |

#### Development & Tooling
| Package | Versi | Kategori | Alasan Penggunaan |
| :--- | :--- | :--- | :--- |
| **Nodemon** | `^3.1.4` | Dev Tooling | Memonitor perubahan file kode dan merestart server secara otomatis untuk siklus pengembangan yang cepat. |
| **ts-node** | `^10.9.2` | TypeScript Execution | Menjalankan file `.ts` secara langsung dalam mode development tanpa perlu kompilasi manual terlebih dahulu. |
| **ESLint & TS-ESLint** | `^10.9.1` / `^8.69.0` | Code Quality | Memastikan standar gaya penulisan kode seragam dan mendeteksi potensi bug sejak dini. |

---

## 4. Struktur Folder & Bedah Setiap File

Proyek ini menggunakan pendekatan **Feature-Based Architecture**. Kode tidak dikelompokkan hanya berdasarkan jenis teknis (bukan sekadar folder controllers/services raksasa), melainkan dikapsulasi ke dalam modul-modul fungsional agar mudah dikembangkan, diuji, dan dipelihara secara terisolasi.

### 4.1 Pohon Direktori

```text
portaldata-api/
├── .env.example
├── .gitignore
├── .prettierrc
├── eslint.config.js
├── nodemon.json
├── package.json
├── PRD.md
├── tsconfig.json
├── vercel.json
├── api/
│   └── index.ts
├── data/
│   └── datasets-cache.json
└── src/
    ├── app.ts
    ├── server.ts
    ├── config/
    │   ├── cache.ts
    │   └── env.ts
    ├── docs/
    │   └── swagger.ts
    ├── middleware/
    │   ├── asyncHandler.ts
    │   ├── errorHandler.ts
    │   └── requestLogger.ts
    ├── modules/
    │   ├── auth/
    │   │   ├── auth.service.ts
    │   │   └── auth.types.ts
    │   ├── dashboard/
    │   │   └── dashboard.routes.ts
    │   ├── dataset/
    │   │   ├── dataset.controller.ts
    │   │   ├── dataset.mapper.ts
    │   │   ├── dataset.routes.ts
    │   │   ├── dataset.service.ts
    │   │   └── dataset.types.ts
    │   ├── kamasuta/
    │   │   ├── kamasuta.client.ts
    │   │   └── kamasuta.types.ts
    │   ├── metadata/
    │   │   ├── metadata.controller.ts
    │   │   ├── metadata.mapper.ts
    │   │   ├── metadata.routes.ts
    │   │   ├── metadata.service.ts
    │   │   └── metadata.types.ts
    │   └── visualization/
    │       ├── visualization.controller.ts
    │       ├── visualization.mapper.ts
    │       ├── visualization.routes.ts
    │       ├── visualization.service.ts
    │       └── visualization.types.ts
    ├── scripts/
    │   ├── seed-cache.ts
    │   └── verify-search.ts
    └── utils/
        ├── response.ts
        └── slugify.ts
```

---

### 4.2 Root Configuration Files

- **`package.json`**: Menyimpan metadata proyek, konfigurasi engine Node.js (`20.x`), script eksekusi (`dev`, `build`, `start`, `lint`), serta daftar dependencies dan devDependencies.
- **`tsconfig.json`**: Konfigurasi compiler TypeScript (target ES2022, module NodeNext, strict mode diaktifkan, dan output build diarahkan ke folder `dist/`).
- **`nodemon.json`**: Mengatur nodemon untuk memantau perubahan file berekstensi `.ts` di dalam direktori `src/` dan menjalankannya melalui `ts-node`.
- **`eslint.config.js`**: Mengonfigurasi linter JavaScript dan TypeScript menggunakan format *flat config* terbaru untuk menjamin konsistensi sintaks.
- **`.prettierrc`**: Aturan penataan kode (semi-colon, single-quote, tab-width, print-width) agar gaya penulisan konsisten di seluruh anggota tim.
- **`.env.example`**: Contoh deklarasi environment variable yang wajib disediakan oleh pengembang sebelum menjalankan aplikasi.
- **`PRD.md`**: Dokumen Product Requirement Document acuan pengembangan backend PortalData.

---

### 4.3 Entry Point Serverless (Vercel)

- **`vercel.json`**: Konfigurasi deployment platform Vercel. Mengarahkan seluruh lalu lintas rute HTTP (`/(.*)`) ke fungsi serverless `api/index.ts` menggunakan builder `@vercel/node`.
- **`api/index.ts`**: Entry point minimalis yang mengimpor instance `app` dari `src/app.ts` dan mengekspornya sebagai default handler fungsi serverless Vercel.

---

### 4.4 Core Application (`src/`)

- **`src/app.ts`**: Pusat konfigurasi aplikasi Express. Di file ini:
  - Dipasang middleware global: `helmet` (keamanan header), `cors` (pengaturan origin), `express.json()`, `express.urlencoded()`, dan `requestLogger`.
  - Didaftarkan rute statis Swagger UI pada `/api-docs` dan endpoint spesifikasi OpenAPI JSON pada `/api-docs.json`.
  - Disediakan endpoint dasar root `/` dan health-check `/health`.
  - Dimuat rute utama `/api/v1/datasets` dan `/api/v1/dashboard`.
  - Ditetapkan *fallback* 404 untuk rute yang tidak terdaftar.
  - Dipasang *error handler* terpusat sebagai middleware paling akhir.
- **`src/server.ts`**: Entry point untuk menjalankan server HTTP lokal mandiri (standalone). Mengikat instance `app` ke IP `0.0.0.0` dan port yang ditentukan pada environment variable (`config.PORT`), menjalankan fungsi `preloadDatasets()` di latar belakang saat server pertama kali dihidupkan, menjadwalkan sinkronisasi berkala dataset dari Kamasuta setiap 60 menit, serta menampilkan log URL Swagger saat server aktif.

---

### 4.5 Konfigurasi (`src/config/`)

- **`src/config/env.ts`**: Memvalidasi seluruh environment variable sistem menggunakan skema Zod (`PORT`, `NODE_ENV`, `KAMASUTA_BASE_URL`, `KAMASUTA_EMAIL`, `KAMASUTA_PASSWORD`). Jika salah satu variabel tidak ada atau bertipe salah, proses akan langsung berhenti (`process.exit(1)`) dan mencetak detail kesalahannya.
- **`src/config/cache.ts`**: Menginisialisasi instance tunggal `NodeCache` dengan interval pemeriksaan pembersihan memori setiap 60 detik. File ini juga mendefinisikan konstanta TTL (*Time To Live*) per kategori data:
  - `DATASET_LIST`: 5 menit (300 detik) untuk query pagination spesifik
  - `DATASET_ALL`: 60 menit (3.600 detik) untuk pool seluruh 18.348 dataset
  - `DATASET_DETAIL`: 30 menit (1.800 detik)
  - `METADATA`: 24 jam (86.400 detik)
  - `INDIKATOR`: 24 jam (86.400 detik)
  - `SUMBER_DATA`: 24 jam (86.400 detik)

---

### 4.6 Middleware (`src/middleware/`)

- **`src/middleware/asyncHandler.ts`**: *Wrapper function* tingkat tinggi untuk controller Express asinkron. Berfungsi menangkap otomatis Promise rejection atau exception dan menyalurkannya ke `next(err)` tanpa memerlukan penulisan blok `try-catch` berulang di setiap fungsi controller.
- **`src/middleware/errorHandler.ts`**: Middleware penanganan error terpusat:
  - Menerjemahkan `ZodError` menjadi HTTP 400 dengan detail field yang bermasalah.
  - Menerjemahkan `AxiosError` (kegagalan upstream dari Kamasuta) menjadi status code yang relevan (umumnya 502 Bad Gateway) dengan pesan ramah pengguna.
  - Menyembunyikan stack trace internal saat berjalan di lingkungan `production` demi keamanan.
- **`src/middleware/requestLogger.ts`**: Membungkus middleware logging `morgan` dengan format preset `'dev'` untuk memonitor lalu lintas HTTP yang masuk ke server secara real-time di terminal.

---

### 4.7 Utility (`src/utils/`)

- **`src/utils/response.ts`**: Standardisasi format payload respons JSON:
  - `sendSuccess<T>(res, data, meta, statusCode)`: Mengembalikan struktur `{ success: true, data: ..., meta: ... }`.
  - `sendError(res, message, statusCode)`: Mengembalikan struktur `{ success: false, message: ... }`.
  - `createNotFoundError(resource)`: Membuat objek error kustom dengan status 404.
  - `PaginationMeta`: Interface untuk informasi total data, halaman saat ini, data per halaman, dan total halaman.
- **`src/utils/slugify.ts`**:
  - `slugify(text)`: Mengubah string judul menjadi string URL yang ramah SEO (huruf kecil, membuang karakter non-alphanumeric, mengganti spasi dengan tanda minus).
  - `extractIdFromSlug(slug)`: Mengekstrak ID angka asli di bagian akhir slug (contoh: `"jumlah-penduduk-123"` $\rightarrow$ `123`) untuk mempermudah pencarian kembali ke API Kamasuta.

---

### 4.8 Dokumentasi OpenAPI (`src/docs/`)

- **`src/docs/swagger.ts`**: Mengonfigurasi spesifikasi OpenAPI 3.0 menggunakan `swagger-jsdoc`. Menyediakan definisi metadata API, lisensi, server target, serta skema data reusable (DTO) seperti `DatasetListItem`, `DatasetDetail`, `TableResponse`, `MetadataResponse`, `ChartResponse`, dan `PaginationMeta`. Dokumen ini juga memindai anotasi JSDoc di seluruh file rute.

---

### 4.9 Modul Fitur (`src/modules/`)

#### A. Modul Auth (`src/modules/auth/`)
- **`auth.types.ts`**: Tipe data untuk `AuthState` (penyimpan token dan masa kedaluwarsa) serta `KamasutaLoginResponse`.
- **`auth.service.ts`**: Mengelola proses login ke endpoint Kamasuta `POST /login` menggunakan kredensial rahasia dari `.env`. Menyediakan fungsi:
  - `login()`: Mengirim kredensial dan mencatat `token` serta `expiresAt`.
  - `getToken()`: Memeriksa apakah token sudah kedaluwarsa (dengan buffer pengaman 60 detik sebelum masa habis). Jika ya, memicu login ulang secara otomatis.
  - `invalidateToken()`: Menghapus token dari memori untuk memaksa re-login saat terjadi penolakan autentikasi.

#### B. Modul Kamasuta Client (`src/modules/kamasuta/`)
- **`kamasuta.types.ts`**: Pendefinisian antarmuka TypeScript untuk memodelkan struktur data mentah yang dikembalikan oleh API Kamasuta (`KamasutaJudulItem`, `KamasutaJudulDetail`, `KamasutaNilaiItem`, `KamasutaNilaiPerJudulResponse`, dll.).
- **`kamasuta.client.ts`**: Instance kustom `AxiosInstance` dengan base URL Kamasuta. Dilengkapi:
  - **Request Interceptor**: Menginjeksi header `Authorization: Bearer <token>` pada setiap request keluar menggunakan `getToken()`.
  - **Response Interceptor**: Mendeteksi jika respons berupa HTTP 401. Bila terjadi, sistem melakukan token invalidation, meminta token baru, dan mengulangi request asli (*transparent retry*) satu kali sebelum mengembalikan error ke klien.

#### C. Modul Dataset (`src/modules/dataset/`)
- **`dataset.types.ts`**: Definisi tipe data respons yang ramah frontend (`DatasetListItem`, `DatasetDetailResponse`, `TableResponse`, dan query parameter pencarian).
- **`dataset.routes.ts`**: Menangani endpoint:
  - `GET /api/v1/datasets`: Mendapatkan daftar dataset dengan pagination dan filter.
  - `GET /api/v1/datasets/:slug`: Detail dataset berdasarkan slug.
  - `GET /api/v1/datasets/:slug/table`: Data nilai yang telah diubah ke format tabel generic (`columns` & `rows`).
  - Menghubungkan sub-route metadata (`/:slug/metadata`) dan chart visualisasi (`/:slug/chart`).
- **`dataset.controller.ts`**: Menerima request Express, memanggil fungsi di service, dan mengirim respons JSON terstandarisasi.
- **`dataset.service.ts`**: Logika bisnis:
  - Menyediakan pool seluruh dataset (~18.348 data) melalui fungsi `getAllDatasets()`, `syncDatasetsFromKamasuta()`, dan `preloadDatasets()`.
  - Mengimplementasikan arsitektur *two-tier caching*: memuat data dari snapshot disk (`data/datasets-cache.json`) langsung ke memori RAM `NodeCache` saat startup (< 10 ms), dan memperbarui data dari Kamasuta secara otomatis setiap 60 menit di latar belakang.
  - Menerapkan pencarian teks komprehensif di memori pada seluruh 18.348 dataset lintas halaman: mencakup judul dataset (`item.judul`), label OPD (`item.opd`), dan instansi sumber data (`item.sumberData`).
  - Menghitung metadata pagination (`total`, `totalPages`, `page`, `perPage`) yang 100% akurat dan sinkron sesuai jumlah data hasil pencarian.
  - Memotong data halaman dengan aman via `.slice((page - 1) * perPage, page * perPage)`.
  - Mengurai slug menjadi ID dataset melalui `resolveDatasetId()`.
  - Dilengkapi *graceful fallback* ke pemanggilan per-halaman langsung ke Kamasuta jika terjadi kendala tak terduga.
- **`dataset.mapper.ts`**: Fungsi transformasi murni (*pure functions*):
  - `mapJudulToListItem()`: Mengubah entitas Kamasuta menjadi item daftar dataset (dilengkapi pembuatan `slug` otomatis).
  - `mapJudulToDetail()`: Mengubah detail Kamasuta menjadi format detail rapi untuk frontend.
  - `mapNilaiToTable()`: Mentransformasi array `KamasutaNilaiItem` menjadi pasangan struktur `columns` (kunci, judul, tipe) dan `rows` (objek dinamis) agar komponen UI tabel di Vue dapat langsung merendernya secara dinamis.

#### D. Modul Metadata (`src/modules/metadata/`)
- **`metadata.types.ts`**: Definisi tipe untuk atribut metadata dataset, kolom indikator, parameter, dan sumber data.
- **`metadata.routes.ts`**: Rute `GET /api/v1/datasets/:slug/metadata` (menggunakan `mergeParams: true` untuk mengakses param `:slug`).
- **`metadata.controller.ts`**: Controller pengambil metadata.
- **`metadata.service.ts`**: Mengambil detail judul, data kolom indikator, parameter terkait (`/parameter/:id`), dan sumber data. Jika suatu data tidak ditemukan di Kamasuta, sistem memberikan nilai fallback representatif `"Tidak tersedia pada sumber data"` sesuai ketentuan PRD.
- **`metadata.mapper.ts`**: Utility pembantu pemetaan metadata.

#### E. Modul Visualisasi (`src/modules/visualization/`)
- **`visualization.types.ts`**: Tipe chart yang didukung (`'bar' | 'line' | 'pie' | 'ranking'`), opsi ECharts (`EChartsOption`), dan struktur respons visualisasi.
- **`visualization.routes.ts`**: Rute `GET /api/v1/datasets/:slug/chart` dengan opsi query parameter `?type=bar|line|pie|ranking`.
- **`visualization.controller.ts`**: Controller penerima permintaan chart.
- **`visualization.service.ts`**: Mengambil nilai dataset, memeriksa tipe chart yang diminta, atau mengaktifkan fungsi deteksi otomatis (`detectChartType()`), lalu memanggil mapper pembuat konfigurasi ECharts.
- **`visualization.mapper.ts`**: Mesin pembangun konfigurasi chart:
  - `detectChartType(items)`: Menganalisis data secara cerdas (apakah data memiliki sekuens tahun berurutan $\rightarrow$ *line chart*, data berjumlah sedikit $\le 6$ $\rightarrow$ *pie chart*, data berjumlah banyak $> 15$ $\rightarrow$ *ranking chart/horizontal bar*, selebihnya $\rightarrow$ *bar chart*).
  - `buildBarOption()`, `buildLineOption()`, `buildPieOption()`, `buildRankingOption()`: Menghasilkan objek konfigurasi JSON lengkap (title, tooltip, legend, grid, xAxis, yAxis, series) yang kompatibel 100% dengan library **Apache ECharts** di frontend Vue.

#### F. Modul Dashboard (`src/modules/dashboard/`)
- **`dashboard.routes.ts`**: Rute placeholder `GET /api/v1/dashboard` yang menyajikan daftar dashboard spesifik (Dashboard Standar Pelayanan Minimal/SPM, Dashboard Harga Komoditas, Dashboard Sebaran UMKM, dan Dashboard Katalog Produk UMKM) yang siap dikembangkan lebih lanjut sesuai kebutuhan dinas.

#### G. Modul UMKM (`src/modules/umkm/`)
- **`umkm.types.ts`**: Definisi tipe data untuk produk UMKM (`UmkmProduct`) dan toko UMKM (`UmkmStore`), beserta query parameter untuk filtering dan pagination.
- **`umkm.routes.ts`**: Menangani endpoint:
  - `GET /api/v1/dashboard/katalog-produk-umkm/products`: Katalog produk UMKM dengan pagination, search, filter marketplace, dan sorting.
  - `GET /api/v1/dashboard/katalog-produk-umkm/stores`: Katalog toko UMKM dengan pagination, search, filter marketplace, dan sorting.
- **`umkm.controller.ts`**: Controller untuk handling request dan response katalog produk dan toko UMKM.
- **`umkm.service.ts`**: Logika bisnis query database PostgreSQL:
  - Filter marketplace (Tokopedia, Shopee, atau semua)
  - Pencarian partial match di nama produk, nama toko, atau kombinasi keduanya
  - Sorting berdasarkan rating (tertinggi/terendah) dan jumlah terjual (tertinggi/terendah)
  - Default sorting: rating DESC, sold_count DESC
  - Pagination dengan metadata lengkap (total, page, perPage, totalPages)

---

### 4.10 Script Otomasi & Verifikasi (`src/scripts/`)

- **`seed-cache.ts`**: Script CLI mandiri untuk mengunduh, mentransformasikan, dan memperbarui snapshot lokal seluruh dataset dari API Kamasuta. Script ini:
  - Mengambil seluruh 18.348 dataset dengan membagi kueri ke dalam 4 batch paralel (@ 5.000 data per batch) sehingga unduhan selesai dalam ~15 detik.
  - Memetakan entitas mentah Kamasuta ke format `DatasetListItem` (lengkap dengan pembuatan slug unik).
  - Menyimpan hasil pemetaan ke file snapshot [data/datasets-cache.json](file:///d:/INTERNSHIP/Code%20Project/portaldata-api/data/datasets-cache.json).
  - Dapat dijalankan sewaktu-waktu melalui perintah: `npm run seed-cache`.
- **`verify-search.ts`**: Script pengujian terotomatisasi (*automated test suite*) untuk memverifikasi integritas fungsi pencarian dataset dan pagination secara menyeluruh:
  - *Test 1 (Default Browsing):* Memastikan 30 data kembali dengan total > 18.000 item saat tanpa filter pencarian.
  - *Test 2 (Search Multi-Halaman):* Menguji pencarian kata kunci (contoh: *"kesehatan"*) pada Halaman 1 dan Halaman 2, memastikan Halaman 2 menyajikan data urutan 31–60 dengan tepat tanpa adanya tumpang tindih (*zero ID overlap*), serta memeriksa kesesuaian kata kunci pada judul, OPD, dan sumber data.
  - *Test 3 (Filter Tahun):* Memverifikasi filter tahun spesifik (contoh: 2026).
  - *Test 4 (Kombinasi Filter):* Memverifikasi kombinasi filter kata kunci dan tahun secara simultan.
  - Mengukur latensi pencarian in-memory untuk memastikan waktu eksekusi tetap berada di bawah 10 ms.
  - Dapat dieksekusi secara instan melalui perintah: `npm run test:search`.

---

### 4.11 Direktori Snapshot Cache (`data/`)

- **`datasets-cache.json`**: File snapshot statis berukuran ~4.71 MB yang memuat representasi JSON lengkap dari seluruh 18.348 dataset publik yang telah terstruktur. Berfungsi sebagai Tier-2 cache storage yang dibaca seketika ke memori RAM `NodeCache` saat aplikasi melakukan *cold start* (< 10 ms), memastikan endpoint pencarian langsung siap melayani trafik pengguna tanpa jeda unduhan jaringan.

---

## 5. Alur Kerja & Mekanisme Backend

### 5.1 Validasi Lingkungan Saat Startup (Fail-Fast)
Ketika server dihidupkan via `server.ts` atau `api/index.ts`, modul `src/config/env.ts` akan langsung dieksekusi sebelum modul lain berjalan. Menggunakan skema Zod:
1. `PORT`: Wajib berupa angka (dikonversi dari string ke integer).
2. `NODE_ENV`: Wajib bernilai `'development'`, `'production'`, atau `'test'`.
3. `KAMASUTA_BASE_URL`: Wajib berupa URL yang valid.
4. `KAMASUTA_EMAIL` & `KAMASUTA_PASSWORD`: Wajib diisi (string tidak kosong).

Jika salah satu konfigurasi tidak terpenuhi, proses inisialisasi langsung dibatalkan dengan kode keluar `1`. Hal ini mencegah server berjalan dalam kondisi yang berisiko mengalami error tersembunyi.

---

### 5.2 Autentikasi Terpusat & Token Refresh Transparan
1. Setiap kali klien memanggil endpoint yang memerlukan data dari Kamasuta, `kamasutaClient` mengaktifkan *request interceptor*.
2. Interceptor meminta token ke `auth.service.ts` melalui `getToken()`.
3. `getToken()` memeriksa status memori `authState`. Jika belum ada atau waktu sekarang melewati `expiresAt - 60 detik`, fungsi `login()` dipanggil secara otomatis.
4. Kredensial akun dikirim ke endpoint Kamasuta `/login` melalui koneksi HTTPS. Token yang diperoleh disimpan di variabel memori server beserta waktu kedaluwarsanya.
5. Jika di tengah jalan Kamasuta menolak request dengan status **401 Unauthorized** (misalnya token di-revoke dari sisi server Kamasuta), *response interceptor* Axios akan mencegat error tersebut, mereset state token (`invalidateToken()`), melakukan login ulang untuk mengambil token baru, dan mengulangi request asli yang sempat gagal secara otomatis (*transparent retry*). Klien tidak akan merasakan putusnya koneksi.

---

### 5.3 Strategi Caching & Mekanisme Pencarian Lintas Halaman

#### 5.3.1 Caching Standar Berbasis Query
Setiap request yang membutuhkan komputasi atau panggilan upstream diperiksa terlebih dahulu ke `node-cache`:
- Dibuat *cache key* unik berbasis parameter request (contoh: `dataset:list:1:20:kesehatan::2023`).
- **Cache Hit:** Data langsung dikembalikan dari RAM dalam hitungan milidetik tanpa memanggil Kamasuta.
- **Cache Miss:** Backend mengambil data, memprosesnya, menyimpannya ke memori dengan masa berlaku (TTL) sesuai jenis data, lalu mengembalikannya ke klien.

#### 5.3.2 Arsitektur Two-Tier Caching untuk Seluruh Dataset (18.348 Data)
API upstream Kamasuta pada endpoint `/judul-list` memiliki total **18.348 dataset**, namun **tidak menyediakan fitur pencarian teks (*text search*)** di sisi server mereka. Untuk memastikan fitur pencarian dan filter di menu Dataset dapat membaca **seluruh dataset** (tidak hanya terbatas pada halaman pertama), backend menerapkan strategi **Two-Tier Caching**:

```mermaid
flowchart TD
    Client["Frontend / User Request\nGET /api/v1/datasets?search=kesehatan&page=1&perPage=30"] --> Router["Express Router"]
    Router --> Svc["dataset.service.ts\ngetDatasetList(query)"]
    
    subgraph Storage ["Two-Tier Cache Pool"]
        Mem["Tier 1: NodeCache (RAM)\nTTL: 60 Menit (< 5 ms)"]
        Disk["Tier 2: Snapshot File (Disk)\ndata/datasets-cache.json (< 10 ms)"]
    end

    Svc -->|1. Cek Memori| Mem
    Mem -.->|Miss saat Startup/Cold Start| Disk
    Disk -.->|Populate Memori| Mem

    subgraph Upstream ["API Upstream Kamasuta"]
        KClient["Kamasuta Client\n4 Batch Paralel @ 5000 Data (~18k Total)"]
    end

    Disk -.->|Jika Snapshot Belum Ada / Interval 60 Menit| KClient
    KClient -.->|Update & Revalidate| Mem
    KClient -.->|Simpan Snapshot Baru| Disk

    Svc --> Filter["In-Memory Filter & Pagination\n1. Filter: judul, opd, sumberData\n2. Hitung total & totalPages akurat\n3. Slice: ((page-1)*perPage, page*perPage)"]
    Filter --> Resp["200 OK Response\nLatensi: < 10 ms | Total: Akurat"]
```

**Keunggulan Arsitektur Ini:**
1. **Pencarian Lintas Seluruh Halaman**: Kata kunci pencarian (`query.search`) memindai seluruh 18.348 dataset secara instan pada atribut `judul`, `opd`, dan `sumberData`. Dataset di halaman 2 (urutan 31–60) dst selalu terbaca secara lengkap.
2. **Kecepatan Instan (< 10 ms)**: Filter dan pagination diproses di memori RAM V8, sehingga respons pencarian hanya memakan waktu 5–10 milidetik.
3. **Kompatibel Multi-Lingkungan**:
   - **Vercel Serverless**: Saat *cold start*, data snapshot sebesar 4.71 MB langsung dibaca dari disk ke RAM dalam waktu < 10 ms, sehingga terhindar dari batas eksekusi timeout serverless Vercel (10–15 detik).
   - **Server Mandiri / Diskominfo Kab. Malang**: Server otomatis memuat cache saat startup (`preloadDatasets()`) dan memperbarui data secara berkala setiap 60 menit melalui background worker.
4. **Graceful Fallback**: Jika terjadi kegagalan tak terduga pada pool cache, sistem secara otomatis beralih (*fallback*) ke pemanggilan per-halaman langsung ke Kamasuta.

---

### 5.4 Transformasi Tabel Generic (Columns & Rows)
API Kamasuta mengembalikan data nilai dalam format vertikal datar:
```json
[
  { "id": 1, "parameter": "Kecamatan Kepanjen", "nilai": "1500", "satuan": "Jiwa" },
  { "id": 2, "parameter": "Kecamatan Singosari", "nilai": "1800", "satuan": "Jiwa" }
]
```
Komponen tabel frontend modern (seperti PrimeVue DataTable atau TanStack Table) membutuhkan data dalam bentuk kolom dinamis dan baris objek. Fungsi `mapNilaiToTable()` di `dataset.mapper.ts` mengubahnya menjadi format:
```json
{
  "columns": [
    { "key": "parameter", "label": "Parameter", "type": "string" },
    { "key": "nilai", "label": "Nilai", "type": "number" },
    { "key": "satuan", "label": "Satuan", "type": "string" }
  ],
  "rows": [
    { "parameter": "Kecamatan Kepanjen", "nilai": 1500, "satuan": "Jiwa" },
    { "parameter": "Kecamatan Singosari", "nilai": 1800, "satuan": "Jiwa" }
  ]
}
```

---

### 5.5 Mesin Visualisasi Data (Auto-Detect ECharts Spec)
Modul visualisasi mampu menentukan representasi grafik yang paling cocok secara otomatis berdasarkan bentuk data yang diterima (`detectChartType`):
- **Line Chart:** Jika data memiliki sekuens tahun berurutan lebih dari 2 titik data.
- **Pie Chart:** Jika jumlah kategori data sedikit ($\le 6$ item) sehingga representasi proporsional lebih mudah dipahami.
- **Ranking Chart (Horizontal Bar):** Jika jumlah data banyak ($> 15$ item) dan perlu diurutkan dari nilai terbesar ke terkecil.
- **Bar Chart:** Digunakan sebagai visualisasi standar (*default*).

Backend merakit opsi Apache ECharts lengkap sehingga tim frontend Vue cukup memasang opsi tersebut langsung ke komponen chart tanpa perlu menulis kode transformasi rumit di sisi browser.

---

### 5.6 Penanganan Error & Normalisasi Respons
Semua respons API dijamin memiliki struktur yang seragam dan mudah diprediksi:

#### Format Berhasil (200 OK)
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "total": 120,
    "page": 1,
    "perPage": 20,
    "totalPages": 6
  }
}
```

#### Format Gagal (400 / 404 / 502 / 500)
```json
{
  "success": false,
  "message": "Dataset tidak ditemukan"
}
```

Jika terjadi kesalahan validasi skema (Zod), respons menyertakan daftar atribut yang salah:
```json
{
  "success": false,
  "message": "Validation error",
  "errors": {
    "email": ["KAMASUTA_EMAIL is required"]
  }
}
```

---

## 6. Dokumentasi Endpoint API

Dokumentasi interaktif Swagger dapat diakses melalui browser pada URL:
👉 `http://localhost:3000/api-docs`

| Method | Endpoint | Keterangan & Parameter | Status Code Utama |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Informasi dasar service dan rute dokumentasi | `200` |
| `GET` | `/health` | Health-check sistem dan status environment | `200` |
| `GET` | `/api-docs` | Antarmuka interaktif Swagger UI | `200` |
| `GET` | `/api-docs.json` | Spesifikasi OpenAPI 3.0 dalam format JSON | `200` |
| `GET` | `/api/v1/datasets` | **Daftar dataset publik**.<br/>*Query params:* `page` (default 1), `perPage` (default 20), `search`, `opd`, `tahun` | `200`, `502` |
| `GET` | `/api/v1/datasets/:slug` | **Detail spesifik dataset** berdasarkan slug unik | `200`, `404`, `502` |
| `GET` | `/api/v1/datasets/:slug/table` | **Data tabel generic** (`columns` dan `rows`) | `200`, `404`, `502` |
| `GET` | `/api/v1/datasets/:slug/metadata` | **Metadata komprehensif** (indikator, parameter, sumber data) | `200`, `404`, `502` |
| `GET` | `/api/v1/datasets/:slug/chart` | **Konfigurasi Apache ECharts**.<br/>*Query param:* `type` (`bar`, `line`, `pie`, `ranking`) | `200`, `404`, `502` |
| `GET` | `/api/v1/dashboard` | **Daftar custom dashboard** (SPM, Harga, UMKM) | `200` |
| `GET` | `/api/v1/dashboard/katalog-produk-umkm/products` | **Katalog produk UMKM**.<br/>*Query params:* `page` (default 1), `perPage` (default 20), `search`, `marketplace` (semua/tokopedia/shopee), `sort` (rating_desc/rating_asc/sold_desc/sold_asc) | `200`, `500` |
| `GET` | `/api/v1/dashboard/katalog-produk-umkm/stores` | **Katalog toko UMKM**.<br/>*Query params:* `page` (default 1), `perPage` (default 20), `search`, `marketplace` (semua/tokopedia/shopee), `sort` (rating_desc/rating_asc/sold_desc/sold_asc) | `200`, `500` |

---

## 7. Panduan Instalasi & Penggunaan

### 7.1 Prasyarat Sistem

Pastikan perangkat Anda telah terpasang:
- **Node.js**: Versi `20.x` (LTS direkomendasikan)
- **npm**: Versi 9.x atau lebih baru
- Akses internet untuk mengunduh packages dan menghubungi endpoint API Kamasuta

Verifikasi versi Node.js dan npm di terminal:
```bash
node -v
npm -v
```

---

### 7.2 Kloning & Pemasangan Dependencies

1. Buka terminal dan masuk ke direktori proyek:
   ```bash
   cd "d:/INTERNSHIP/Code Project/portaldata-api"
   ```
2. Pasang seluruh pustaka dependensi yang dibutuhkan:
   ```bash
   npm install
   ```

---

### 7.3 Konfigurasi Environment Variables

Salin file `.env.example` menjadi `.env`:

```bash
# Untuk sistem operasi Linux / macOS
cp .env.example .env

# Untuk sistem operasi Windows (PowerShell)
Copy-Item .env.example .env
```

Buka file `.env` dan isi dengan konfigurasi yang sesuai:

```env
# Port server backend lokal
PORT=3000

# Mode environment: development | production | test
NODE_ENV=development

# URL Utama API Kamasuta
KAMASUTA_BASE_URL=https://kamasuta.malangkab.go.id/api

# Akun Akses API Kamasuta (Dapatkan dari pengelola / dinas)
KAMASUTA_EMAIL=email_akun_kamasuta_anda@malangkab.go.id
KAMASUTA_PASSWORD=password_kamasuta_anda

# Database PostgreSQL (untuk fitur Katalog Produk UMKM)
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password_database_anda
DB_NAME=portaldata
```

> [!NOTE]
> Fitur **Dashboard Katalog Produk UMKM** memerlukan koneksi database PostgreSQL. Pastikan database sudah dibuat dan tabel `umkm_products` serta `umkm_stores` sudah di-setup sesuai schema yang tersedia di dokumentasi.

> [!WARNING]
> Jangan pernah mengunggah (commit) file `.env` asli yang berisi kata sandi ke dalam repositori publik (Git). Pastikan file `.env` sudah masuk ke dalam `.gitignore`.

---

### 7.4 Menjalankan Mode Development

Jalankan perintah berikut untuk mengaktifkan server lokal dengan fitur *hot-reload* (Nodemon + ts-node):

```bash
npm run dev
```

Jika konfigurasi valid, terminal akan menampilkan output:
```text
PortalData API berjalan di http://localhost:3000
Dokumentasi Swagger: http://localhost:3000/api-docs
Environment: development
```

Anda dapat membuka browser dan mengakses `http://localhost:3000/api-docs` untuk mulai menguji endpoint.

---

### 7.5 Kompilasi & Menjalankan Mode Production

Untuk menjalankan aplikasi dalam performa optimal di server produksi:

1. Lakukan kompilasi file TypeScript (`.ts`) menjadi JavaScript murni (`.js`) ke folder `dist/`:
   ```bash
   npm run build
   ```
2. Jalankan aplikasi hasil kompilasi:
   ```bash
   npm start
   ```

---

### 7.6 Sinkronisasi Snapshot Cache Dataset

Secara default, file snapshot `data/datasets-cache.json` telah disertakan di dalam repositori sehingga server langsung siap melayani request pencarian dengan latensi rendah (< 10 ms).

Namun jika Anda ingin memperbarui atau mengunduh ulang seluruh dataset dari Kamasuta secara manual (misal saat inisialisasi server baru):

```bash
npm run seed-cache
```

Perintah ini akan menghubungi API Kamasuta, mengambil seluruh dataset secara paralel dalam 4 batch (@ 5.000 data), memetakannya, dan menyimpannya kembali ke `data/datasets-cache.json`.

---

### 7.7 Pengujian Fungsionalitas Pencarian Dataset

Untuk menjalankan rangkaian pengujian terotomatisasi yang memverifikasi pagination multi-halaman, pencarian kata kunci, dan filter:

```bash
npm run test:search
```

---

### 7.8 Pemeriksaan Kualitas Kode (Linting)

Untuk memastikan kode tetap bersih dan mematuhi aturan standar yang telah ditetapkan:

```bash
npm run lint
```

---

### 7.9 Deployment ke Vercel Serverless

Proyek ini telah dikonfigurasi secara bawaan untuk dapat dideploy sebagai fungsi serverless di **Vercel**:

1. **Struktur Pendukung Vercel:**
   - File `vercel.json` mengatur agar semua route dialihkan ke fungsi serverless `api/index.ts`.
   - File `package.json` memiliki script khusus `"vercel-build": "npm run build"`.
2. **Langkah Deployment via Vercel CLI:**
   ```bash
   # Login ke Vercel jika belum
   npx vercel login

   # Deploy ke tahap preview
   npx vercel

   # Deploy ke tahap production
   npx vercel --prod
   ```
3. **Konfigurasi Environment Variable di Dashboard Vercel:**
   Pastikan Anda menambahkan environment variables yang sama di **Project Settings $\rightarrow$ Environment Variables** pada dashboard Vercel:
   - `NODE_ENV` = `production`
   - `KAMASUTA_BASE_URL` = `https://kamasuta.malangkab.go.id/api`
   - `KAMASUTA_EMAIL` = `(email kredensial Kamasuta)`
   - `KAMASUTA_PASSWORD` = `(password kredensial Kamasuta)`

---

## 8. Keamanan & Catatan Operasional

1. **Penanganan Sertifikat SSL Self-Signed / Custom CA:**
   Pada file `auth.service.ts` dan `kamasuta.client.ts`, koneksi HTTPS menggunakan `https.Agent({ rejectUnauthorized: false })`. Opsi ini diterapkan untuk memastikan koneksi ke server upstream Kamasuta tetap dapat terjalin dengan stabil meskipun terdapat perbedaan rantai sertifikat SSL pada infrastruktur jaringan server daerah.
2. **CORS Whitelist:**
   Konfigurasi CORS pada `src/app.ts` secara default mengizinkan origin:
   - `http://localhost:5173` (Frontend Vue lokal via Vite)
   - `https://portaldata-ex.vercel.app` (Frontend Vue tahap live demo)
   Jika domain frontend baru ditambahkan, perbarui array `origin` pada middleware CORS di `src/app.ts`.
3. **In-Memory Cache pada Serverless:**
   Saat dideploy di lingkungan serverless seperti Vercel, instance memori `node-cache` bersifat *ephemeral* (terikat pada siklus hidup container serverless). Jika kebutuhan skalabilitas di masa depan membutuhkan cache persisten antar instance, instance `node-cache` dapat dimigrasikan secara transparan ke provider cache terdistribusi seperti Redis / Upstash.

---

<p align="center">
  <b>PortalData Kabupaten Malang</b> &bull; Dikembangkan dengan Express.js & TypeScript
</p>
