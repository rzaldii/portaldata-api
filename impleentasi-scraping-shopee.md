# Rencana Implementasi Data Toko UMKM Shopee

Tanggal tinjauan: 19 Oktober 2026

## Tujuan

Menemukan dan menampilkan toko online di Shopee yang berpotensi merupakan UMKM Kabupaten Malang melalui katalog PortalData. Data yang ditampilkan harus dapat ditelusuri ke sumbernya, memiliki tanggal pengambilan/pembaruan, dan tidak menyatakan sebuah toko sebagai UMKM terverifikasi jika kriterianya belum dibuktikan.

## Keputusan awal: akses data harus sah dan diizinkan

Sebelum membuat crawler/scraper atau menjalankan pengambilan otomatis, minta persetujuan tertulis Shopee yang secara jelas mencakup tujuan, cakupan data, metode, frekuensi, penyimpanan, dan publikasi. Syarat Layanan Shopee Indonesia menyebut robot, spider, perangkat otomatis maupun proses manual untuk memantau/menyalin konten memerlukan persetujuan tertulis sebelumnya. [Syarat Layanan Shopee Indonesia, bagian 3.1](https://help.shopee.co.id/portal/4/article/71187?previousPage=other+articles)

Evaluasi akses API resmi terlebih dahulu. Shopee Affiliate API menjelaskan kemampuan untuk memperoleh daftar penawaran toko/brand/produk, tetapi bukan bukti bahwa akses tersebut menyediakan penemuan toko UMKM berdasarkan lokasi Kabupaten Malang atau izin untuk memublikasikan ulang semua field. [Shopee Help Center: API Access](https://help.shopee.sg/portal/10/article/191702-API-Access). Dokumen Affiliate Open API Shopee Thailand menyebut akses memerlukan pengajuan dan persetujuan; persyaratan/ketentuan Indonesia perlu dikonfirmasi langsung dan tidak boleh diasumsikan sama. [Shopee Help Center Thailand: proses pengajuan API](https://help.shopee.co.th/portal/4/article/198622-%E0%B8%82%E0%B8%B1%E0%B9%89%E0%B8%99%E0%B8%95%E0%B8%AD%E0%B8%99%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%82%E0%B8%AD%E0%B9%80%E0%B8%9B%E0%B8%B4%E0%B8%99-Affiliate-Open-API)



## Pemahaman project saat ini

### Frontend `portaldata-ex`

- Vue 3 + TypeScript memuat halaman katalog di `src/views/UmkmCatalogView.vue` melalui `src/api/umkmCatalog.api.ts`.
- Frontend meminta `GET /dashboard/katalog-produk-umkm/products` dan `/stores` dengan filter `page`, `perPage`, `search`, `marketplace`, dan `sort`.
- Kontrak `UmkmProduct` dan `UmkmStore` di `src/types/index.ts` memiliki nama, URL, foto, harga/rating/penjualan, marketplace, dan timestamp. Belum ada kabupaten/kecamatan, sumber/izin, tingkat verifikasi UMKM, kategori usaha, atau status listing.
- `UmkmStoreCard.vue` dan `UmkmProductCard.vue` dapat digunakan ulang untuk tampilan dasar. Field lokasi sekarang hanya ada di produk, belum ada pada toko.
- Dashboard peta UMKM menggunakan `src/data/umkmPoints.ts` (dummy lokal), terpisah dari katalog marketplace.

### Backend `portaldata-api`

- Backend adalah Express + TypeScript BFF dan PostgreSQL; endpoint katalog membaca tabel `umkm_stores` dan `umkm_products`.
- Skema di `query_sql/create_table.sql` mencakup `store_url`, `image_url`, `store_name`, rating/penjualan, marketplace, serta data produk. `store_url` dan `product_url` sudah unik.
- Service melakukan pencarian, filter marketplace, urut, dan pagination SQL. Frontend tidak mengambil Shopee secara langsung.
- Di repo yang ditinjau, tidak ditemukan modul/pekerjaan ingestion Shopee. Scheduler pada `src/server.ts` dipakai untuk sinkronisasi dataset Kamasuta; belum ada pipeline marketplace yang terdokumentasi.
- Berarti pekerjaan inti ada di backend dan skema data; frontend sebagian besar bisa memakai endpoint katalog yang sama setelah kontrak data disepakati.

## Definisi produk dan kriteria “calon UMKM”

Shopee listing saja tidak cukup untuk membuktikan status UMKM atau lokasi usaha. Rencana memakai dua status yang eksplisit:

1. **Kandidat**: toko dengan bukti publik yang mendukung keterkaitan dengan Kabupaten Malang (misalnya keterangan lokasi/profil atau konfirmasi langsung), dan ciri usaha kecil masih perlu diverifikasi. Tampilkan sebagai “Kandidat UMKM”, bukan “UMKM terverifikasi”.
2. **Terverifikasi**: pelaku usaha/dinas mengonfirmasi domisili dan skala menggunakan proses yang disetujui, dengan tanggal dan metode verifikasi tersimpan. Jangan meminta atau menampilkan dokumen identitas sensitif di katalog publik.

Kriteria operasional perlu disepakati dengan pemilik PortalData/dinas: definisi UMKM yang dipakai, bukti minimum lokasi Kabupaten Malang, perlakuan toko yang mengirim ke Malang tetapi berdomisili di luar daerah, dan mekanisme koreksi/penghapusan.

## Arsitektur yang disarankan

```text
Sumber yang diizinkan (API/izin tertulis atau pengajuan sukarela)
        -> job ingestion backend (terjadwal/manual, terbatas, dapat dihentikan)
        -> raw/staging + provenance dan status review
        -> normalisasi, deduplikasi, klasifikasi kandidat, validasi
        -> PostgreSQL katalog
        -> endpoint BFF /stores dan /products
        -> Vue katalog dengan label sumber, verifikasi, dan tanggal pembaruan
```

Jangan menaruh kredensial/API secret di frontend. Pisahkan adapter sumber Shopee dari model katalog internal agar sumber data di masa depan dapat diganti. Jangan mengakali CAPTCHA, login, pembatasan akses, anti-bot, atau rate limit; saat akses ditolak/terbatas, job harus berhenti dan memberi status operasional, bukan mencoba menyamarkan klien.

## Model data yang perlu ditambah

Pertahankan tabel produk/toko yang sudah ada, tambahkan data untuk identitas sumber, status, geografi, dan provenance. Bentuk akhir ditetapkan setelah API/izin dan sampel respons diketahui.

### `umkm_stores` (usulan)

- `source` / `marketplace` (Shopee)
- `source_store_id` bila memang disediakan dan penggunaannya diizinkan
- `store_url` (canonical, unik per marketplace)
- `store_name`, `image_url` hanya jika hak/ketentuan mengizinkan publikasi
- `location_text` mentah seperlunya; `kabupaten_code`, `kecamatan_code` hasil normalisasi bila ada bukti
- `umkm_status`: `candidate`, `verified`, `rejected`, `needs_review`
- `verification_method`, `verified_at`, `verification_source`
- `source_first_seen_at`, `source_last_seen_at`, `last_checked_at`
- `consent_or_permission_ref` / referensi catatan izin, bukan kredensial
- timestamps dan status aktif/nonaktif

### Produk dan provenance

- Hubungkan produk ke toko menggunakan `store_id` (FK), bukan hanya `store_name`.
- Simpan atribut publik minimum yang disetujui: judul, URL, harga bila diizinkan, kategori, dan timestamp pengamatan.
- Hindari mengambil/menyimpan nama pribadi, telepon, alamat lengkap, chat, ulasan pengguna, atau data pembeli.
- Pertimbangkan tabel `ingestion_runs` dan `source_records` untuk status job, waktu, versi mapper, checksum, error yang telah disamarkan, serta jejak sumber. Tetapkan retensi dan proses penghapusan.
- Gambar produk/toko: lebih aman menyimpan URL hanya jika lisensi/ketentuan memperbolehkan. Jangan mengunduh dan meng-host ulang sebelum hak publikasi dipastikan.

Migrasi perlu mempertahankan data Tokopedia yang ada dan memastikan keunikan URL bersifat marketplace-aware (misalnya unique `(marketplace, store_url)` bila URL tidak global).

## Tahapan implementasi

### Tahap 0 — akses, tujuan, dan batasan (gerbang wajib)

1. Hubungi Shopee untuk memperoleh konfirmasi tertulis mengenai API/metode yang boleh dipakai untuk pencarian dan publikasi data toko/produk.
2. Pastikan hak penggunaan untuk setiap field: nama, URL, gambar, rating, angka terjual, lokasi, serta durasi penyimpanan/cache.
3. Konfirmasi aturan API, rate limit, atribusi, masa berlaku data, serta syarat akun/eligibility.
4. Sepakati definisi “UMKM Kabupaten Malang”, status verifikasi, tujuan penggunaan (katalog publik atau riset internal), dan PIC penghapusan.


**Keluaran:** matriks izin field, bukti persetujuan/ketentuan API, dan definisi kriteria UMKM.

### Tahap 1 — desain ingestion dan skema

1. Tambahkan adapter `shopee` di backend, boundary provider yang dapat diganti, schema validation (misalnya Zod), normalizer, serta pemetaan error upstream.
2. Tambahkan staging dan migrasi tabel; tetapkan indeks untuk marketplace, status, lokasi, nama, URL canonical, serta relasi toko-produk.
3. Rancang job manual untuk pilot dan scheduler hanya setelah kebijakan frekuensi API diketahui. Untuk serverless Vercel, gunakan scheduler/worker persisten yang cocok; jangan mengandalkan proses interval dalam function ephemeral.
4. Tambahkan idempotensi/upsert, pagination sesuai dokumentasi resmi, checkpoint/resume, retry terbatas untuk error sementara, backoff menghormati `Retry-After`, dan circuit breaker.
5. Catat run ID dan metrik agregat; jangan log token, cookie, respons mentah yang memuat data berlebih, atau informasi personal.

### Tahap 2 — pilot data terbatas

1. Uji hanya dengan akun/API dan kuota yang disetujui, cakupan lokasi/kategori kecil, serta jumlah record yang ditentukan bersama pemilik PortalData.
2. Simpan hasil ke staging terlebih dahulu; audit contoh hasil dan asal setiap field.
3. Uji normalisasi lokasi dan deduplikasi toko, termasuk nama yang mirip, URL berubah, listing hilang, dan produk yang sama dari beberapa listing.
4. Review kandidat secara manusiawi atau minta konfirmasi langsung; jangan melabeli otomatis sebagai UMKM terverifikasi hanya dari kata kunci/nama produk.
5. Ukur kualitas cakupan Kabupaten Malang, presisi kandidat, duplikasi, kelengkapan field, biaya operasional, dan tingkat kegagalan.

**Keluaran:** laporan pilot dan keputusan lanjut/perbaiki/berhenti.

### Tahap 3 — API katalog untuk frontend

Pertahankan endpoint katalog yang sekarang, tambahkan filter yang dibutuhkan sesudah model disepakati:

- `marketplace=shopee`
- `kabupaten`, `kecamatan`, `category`, `umkmStatus`
- `lastUpdated` / rentang waktu bila perlu
- pencarian dan sort tetap tervalidasi, pagination dengan batas maksimal

Tambahkan endpoint metadata/status sumber (misalnya waktu sinkron terakhir dan label sumber), bukan endpoint untuk memicu crawl publik. Swagger perlu mendokumentasikan arti status, sumber, keterbatasan data, dan kebijakan data stale.

### Tahap 4 — integrasi UI

1. Gunakan `UmkmCatalogView.vue` dan card yang ada; tambahkan filter wilayah/status dan label “Kandidat”/“Terverifikasi”.
2. Tampilkan sumber, tanggal pembaruan, link menuju toko, penjelasan klasifikasi, serta cara mengoreksi atau meminta penghapusan.
3. Tampilkan state data stale, sumber tidak tersedia, kosong, dan kegagalan tanpa menghapus katalog yang tersimpan.
4. Jangan menyebut katalog sebagai data resmi Pemkab kecuali ada pengesahan eksplisit.
5. Buat alur untuk toko yang meminta koreksi/penghapusan dan pastikan perubahan propagasi ke cache/API.

### Tahap 5 — operasi dan pemeliharaan

- Jadwalkan refresh pada frekuensi yang diizinkan, dengan kuota maksimal dan kill switch.
- Tandai listing yang tidak ditemukan sebagai `unavailable` setelah kebijakan grace period; jangan langsung menghapus histori tanpa aturan retensi.
- Pantau umur data, jumlah kandidat/terverifikasi, error sumber, duplikasi, dan permintaan koreksi.
- Buat prosedur rotasi secret, backup/migrasi DB, pemulihan job, penghapusan data, serta audit izin tahunan/perubahan ketentuan.

## Batas MVP yang disarankan

- Satu sumber: Shopee, hanya melalui akses yang dikonfirmasi di Tahap 0.
- Fokus data toko terlebih dahulu; data produk hanya jika penting dan secara eksplisit diizinkan.
- Cakupan geografi Kabupaten Malang, tanpa klaim kelengkapan.
- Ingestion manual/terkendali untuk pilot sebelum penjadwalan rutin.
- Publikasi hanya data minimum yang diizinkan; status “Kandidat” sampai diverifikasi.
- Tidak mengambil data personal pembeli/penjual, tidak melakukan pemeringkatan kesehatan/keandalan penjual, dan tidak menyediakan kontak di luar URL toko publik.

## Kriteria penerimaan

- Ada dasar izin/API terdokumentasi untuk metode dan field yang digunakan.
- Pengambilan berjalan dari backend dan tidak mengekspos secret ke Vue/browser.
- Job idempoten; pengulangan tidak menggandakan toko/produk; kegagalan upstream tidak merusak katalog tersimpan.
- Lokasi dan status verifikasi memiliki asal-usul dan waktu pencatatan; kandidat tidak disamakan dengan terverifikasi.
- Endpoint mendukung filter, pagination, dan respons konsisten dengan kontrak frontend.
- UI memberi atribusi/sumber, tanggal pembaruan, status, keterbatasan, serta jalur koreksi/penghapusan.
- Ada kill switch, batas frekuensi/kuota, logging aman, retensi, dan prosedur penghapusan.
- Pilot menunjukkan presisi kandidat dan kelengkapan lokasi memenuhi ambang yang disetujui pemilik data.

## Pertanyaan keputusan untuk pemilik produk (bukan penghambat penyusunan rencana)

1. Apakah katalog akan menjadi direktori publik untuk promosi pelaku usaha, atau dataset analitik internal? Tujuan ini menentukan field dan hak publikasi.
2. Apa bukti minimum agar toko dapat disebut berlokasi di Kabupaten Malang dan berstatus UMKM?
3. Apakah pemilik sudah mempunyai akses API atau kontak/izin tertulis Shopee? Tanpa itu, jalur yang dapat segera dikerjakan adalah intake sukarela/manual.
4. Perlukah data produk pada MVP, atau cukup profil toko dan tautan Shopee?

## Daftar task implementasi

Task disusun menurut urutan dependensi. Task bertanda **Gerbang** harus selesai sebelum ingestion Shopee diaktifkan di lingkungan mana pun.

### Epic A — Tujuan, akses, dan tata kelola data

- [ ] **A1 — Tetapkan tujuan katalog.** Putuskan apakah fitur menjadi direktori promosi publik atau alat analitik internal.
  - Selesai jika tujuan, audiens, dan penggunaan data tertulis dan disetujui pemilik produk.
- [ ] **A2 — Tetapkan definisi UMKM dan cakupan wilayah.** Tentukan bukti lokasi Kabupaten Malang, kriteria UMKM, dan perlakuan toko yang hanya mengirim ke wilayah tersebut.
  - Selesai jika aturan status kandidat/terverifikasi/rejected dan metode verifikasi didokumentasikan.
- [ ] **A3 — Gerbang: konfirmasi akses dan izin Shopee.** Minta izin tertulis atau akses API resmi yang mencakup metode, field, frekuensi, penyimpanan, atribusi, dan publikasi.
  - Selesai jika persetujuan/ketentuan API dan matriks izin setiap field tersimpan sebagai catatan proyek.
- [ ] **A4 — Tetapkan kebijakan privasi, retensi, dan penghapusan.** Daftarkan field yang boleh disimpan, durasi, cara koreksi/penghapusan, serta PIC penanganan permintaan.
  - Selesai jika kebijakan disetujui dan tidak ada field sensitif yang tidak diperlukan dalam rancangan.
- [ ] **A5 — Pilih MVP dan sumber.** Putuskan toko saja atau toko+produk; jika akses API belum ada, siapkan intake sukarela/manual.
  - Selesai jika cakupan pilot, batas jumlah record, dan sumber MVP tertulis.

### Epic B — Kontrak data dan database (portaldata-api)

- [ ] **B1 — Definisikan kontrak toko dan produk katalog.** Tambahkan rancangan field sumber, marketplace, lokasi terstandardisasi, status UMKM, tanggal pengamatan, dan provenance.
  - Selesai jika kontrak API dan TypeScript disepakati dengan frontend.
- [ ] **B2 — Rancang migrasi PostgreSQL.** Tambahkan status, geografi, provenance, relasi produk-ke-toko, serta identitas marketplace yang stabil.
  - Selesai jika migrasi dapat diterapkan tanpa menghapus data Tokopedia yang ada dan memiliki strategi rollback.
- [ ] **B3 — Tambahkan indeks dan constraint.** Pastikan URL canonical/ID sumber unik per marketplace, FK valid, dan filter katalog terindeks.
  - Selesai jika query katalog tidak menghasilkan duplikasi saat upsert berulang.
- [ ] **B4 — Tambahkan status ingestion dan audit.** Buat pencatatan run, jumlah diproses/ditolak/gagal, waktu, versi mapper, dan alasan validasi.
  - Selesai jika run dapat ditelusuri tanpa menyimpan secret atau payload berlebihan di log.

### Epic C — Ingestion backend

- [ ] **C1 — Implementasikan adapter sumber yang diizinkan.** Buat batas provider terpisah untuk API Shopee atau intake manual; validasi respons upstream.
  - Selesai jika adapter mengubah sampel input sah menjadi kontrak internal tervalidasi.
- [ ] **C2 — Implementasikan normalisasi dan deduplikasi.** Normalisasi URL/nama/lokasi, hubungkan produk ke toko, dan tandai data ambigu untuk review.
  - Selesai jika fixture duplikat/berubah URL ditangani tanpa membuat record ganda yang tak terkendali.
- [ ] **C3 — Implementasikan upsert dan checkpoint.** Buat job idempoten, dapat dilanjutkan, dan tidak menimpa field terverifikasi dengan data otomatis.
  - Selesai jika menjalankan input yang sama berulang kali menghasilkan keadaan DB yang konsisten.
- [ ] **C4 — Tambahkan kontrol operasi.** Terapkan pagination sesuai API resmi, batas volume, retry/backoff yang diizinkan, timeout, circuit breaker, dan kill switch.
  - Selesai jika batasan konfigurasi diterapkan dan job berhenti saat akses ditolak atau kuota terlampaui.
- [ ] **C5 — Buat perintah ingestion manual untuk pilot.** Jalankan dalam mode staging/dry-run sebelum mode persist.
  - Selesai jika operator dapat melihat ringkasan perubahan dan membatalkan sebelum impor.
- [ ] **C6 — Tambahkan scheduler hanya jika layak.** Pilih worker/cron persisten yang sesuai deployment; hindari interval proses dalam function serverless ephemeral.
  - Selesai jika jadwal dapat dinonaktifkan, berjalan sesuai frekuensi yang diizinkan, dan tiap run tercatat.

### Epic D — Review dan verifikasi UMKM

- [ ] **D1 — Buat alur review kandidat.** Sediakan daftar record untuk pemeriksaan bukti wilayah dan kriteria UMKM.
  - Selesai jika reviewer dapat menetapkan candidate/verified/rejected/needs_review dengan alasan dan waktu.
- [ ] **D2 — Tambahkan koreksi dan penghapusan.** Catat permintaan, tindakan, status, dan propagasi perubahan ke cache/API.
  - Selesai jika toko dapat dikoreksi/dihapus sesuai kebijakan dan jejak tindakannya tersedia.
- [ ] **D3 — Ukur kualitas klasifikasi.** Hitung presisi kandidat berdasarkan sampel yang direview, cakupan, kelengkapan lokasi, dan tingkat duplikasi.
  - Selesai jika pemilik produk menetapkan ambang pilot dan laporan menunjukkan hasil terhadap ambang tersebut.

### Epic E — API katalog publik

- [ ] **E1 — Perluas query toko dan produk.** Tambahkan filter marketplace, kabupaten/kecamatan, kategori, dan status verifikasi dengan validasi serta batas pagination.
  - Selesai jika filter dapat dikombinasikan dan meta pagination tetap konsisten.
- [ ] **E2 — Tambahkan metadata kesegaran dan sumber.** Sajikan waktu sinkron terakhir/status sumber tanpa menyediakan pemicu crawl publik.
  - Selesai jika frontend bisa menampilkan atribusi dan data stale secara akurat.
- [ ] **E3 — Perbarui Swagger dan contoh respons.** Dokumentasikan definisi status, field nullable, sumber, tanggal pembaruan, dan keterbatasan cakupan.
  - Selesai jika kontrak tersedia di API docs dan cocok dengan respons aktual.

### Epic F — Frontend katalog UMKM (portaldata-ex)

- [ ] **F1 — Perbarui tipe TypeScript dan API client.** Samakan kontrak toko/produk/query/response dengan backend.
  - Selesai jika tidak ada casting longgar untuk field baru dan respons dapat dipetakan dengan aman.
- [ ] **F2 — Tambahkan filter wilayah, kategori, dan status.** Integrasikan ke `UmkmCatalogView.vue` dan pertahankan filter saat berpindah tab jika UX menghendaki.
  - Selesai jika kombinasi filter menghasilkan query yang sesuai dan reset mengembalikan nilai awal.
- [ ] **F3 — Tampilkan provenance dan status.** Tambahkan label Kandidat/Terverifikasi, sumber, tanggal diperbarui, dan penjelasan klasifikasi.
  - Selesai jika pengguna tidak dapat salah mengira kandidat sebagai data terverifikasi/resmi.
- [ ] **F4 — Tambahkan tautan toko yang aman.** Validasi URL eksternal dan buka dengan atribut keamanan yang sesuai.
  - Selesai jika tautan hanya menuju URL Shopee yang valid dan tidak membuka risiko tabnabbing.
- [ ] **F5 — Tambahkan state loading, kosong, stale, dan error.** Pertahankan data terakhir yang valid saat sumber gagal, dengan indikator umur data.
  - Selesai jika setiap status tampil jelas dan tidak memberi kesan katalog telah diperbarui saat gagal.
- [ ] **F6 — Tambahkan jalur koreksi/penghapusan.** Sediakan petunjuk kontak/form sesuai keputusan produk.
  - Selesai jika pengguna menemukan cara mengajukan perubahan dari halaman katalog.

### Epic G — Pilot, rilis, dan operasi

- [ ] **G1 — Jalankan pilot terbatas di staging.** Gunakan cakupan kecil dan sampel yang diizinkan; review data sebelum publikasi.
  - Selesai jika laporan kualitas, risiko, volume, dan biaya ditinjau pemilik produk.
- [ ] **G2 — Perbaiki hasil pilot dan sign-off.** Tutup isu kualitas, izin, atau UX yang menghalangi.
  - Selesai jika pemilik data menyetujui ambang dan cakupan rilis MVP.
- [ ] **G3 — Siapkan observability dan runbook.** Dokumentasikan status sumber, alarm kegagalan, kuota, rotasi secret, backup, dan prosedur kill switch.
  - Selesai jika operator dapat mendiagnosis dan menghentikan ingestion tanpa perubahan kode.
- [ ] **G4 — Rilis bertahap.** Aktifkan endpoint/UI terlebih dahulu sesuai feature flag, lalu ingestion terjadwal hanya setelah semua gerbang terpenuhi.
  - Selesai jika produksi memiliki monitoring, pemilik operasional, dan prosedur rollback.

## Urutan eksekusi ringkas

```text
A1–A5 -> B1–B4 -> C1–C5 -> D1–D3 -> E1–E3 + F1–F6 -> G1–G4
                       \-> C6 setelah frekuensi dan deployment dipastikan
```

Pekerjaan UI/API dengan fixture sintetis dapat dimulai setelah A1, A2, A4, A5, dan B1 disepakati; koneksi ke Shopee dan ingestion data riil tetap menunggu A3. Jika A3 tidak terpenuhi, implementasikan adapter intake sukarela/manual dan jangan mengaktifkan scraper.


## Backend implementation status (19 October 2026)

This tracker records implementation in this backend checkout. The database migration has not been applied to any database.

### Epic A - Scope and governance

- [x] A1 - Product owner selected a public directory.
- [ ] A2 - Candidate until verified is agreed; objective proof of Kab. Malang location and verification method still need definition.
- [ ] A3 - BLOCKED: no verified permission/API contract for collection and publication of Shopee fields. No Shopee request code was added.
- [ ] A4 - Retention, correction/deletion policy, and responsible contact are unresolved.
- [ ] A5 - Store discovery is the target; store-only vs product data and a manual intake fallback remain undecided.

### Epic B - Data contract and database

- [x] B1 - Store/product backend types extended with geography, category, status, and observation/verification metadata.
- [x] B2 - Added additive migration `query_sql/migrations/20261019_umkm_catalog_governance.sql`. Not yet applied.
- [x] B3 - Added indexes and a store foreign key for the optional product-to-store relationship.
- [ ] B4 - Ingestion run table exists in the migration; no job currently writes ingestion-run records.

### Epic C - Ingestion

- [ ] C1-C6 - BLOCKED pending an allowed source and its official schema/sample. No scraper, HTTP client, import CLI, scheduler, or live connection was added.

### Epic D - Review and verification

- [ ] D1-D2 - Deferred by product owner. No review, status mutation, correction, or deletion endpoints were added.
- [ ] D3 - Pending a data pilot and agreed evidence/quality thresholds.

### Epic E - Public catalog API

- [x] E1 - Added query validation and filters `kabupaten`, `kecamatan`, `category`, and `umkmStatus`; rejected records cannot be queried publicly; pagination is capped at 100.
- [x] E2 - Added `GET /api/v1/dashboard/katalog-produk-umkm/source-status` for public freshness metadata.
- [x] E3 - Documented catalog schemas, filters, status semantics, and source-status response in Swagger.

### Contract notes for frontend

- Store query: `page`, `perPage`, `search`, `marketplace`, `sort`, `kabupaten`, `kecamatan`, `category`, `umkmStatus`.
- Product query accepts the same filters. Geographic/status filters only match products linked to a store; unlinked products remain visible in the unfiltered catalog.
- Public `umkmStatus` values are `candidate`, `verified`, and `needs_review`. `rejected` is intentionally excluded.
- Stores marked inactive or rejected, and products linked to those stores, are omitted from public catalog responses.
- Existing records migrate to `needs_review`; UI should display that status clearly.
- Source status returns `not_configured` and null timestamps until an authorized ingestion job records data.
- Apply the SQL migration before using the updated catalog endpoints.
