import 'dotenv/config';

import app from './app';
// import publicationRouter from './modules/publication/publication.router';
import { config } from './config/env';
import { preloadDatasets, syncDatasetsFromKamasuta } from './modules/dataset/dataset.service';
import { runFullShopeeIngestion, closeIngestion } from './modules/dashboard/umkm/ingestion';

app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`\n PortalData API berjalan di http://localhost:${config.PORT}`);
  console.log(` Dokumentasi Swagger: http://localhost:${config.PORT}/api-docs`);
  console.log(` Environment: ${config.NODE_ENV}\n`);

  // Preload dataset ke cache memori di latar belakang
  preloadDatasets().catch((err) =>
    console.error(`[Server] Gagal preload dataset: ${err.message}`)
  );

  // Jadwalkan sinkronisasi berkala setiap 60 menit untuk Kamasuta
  setInterval(() => {
    console.log('[Server] Menjalankan sinkronisasi berkala dataset dari Kamasuta...');
    syncDatasetsFromKamasuta().catch((err) =>
      console.error(`[Server] Gagal sinkronisasi berkala dataset: ${err.message}`)
    );
  }, 60 * 60 * 1000);

  // Jadwalkan scraping Shopee UMKM (default: setiap 24 jam)
  const shopeeIntervalHours = config.SHOPEE_SCRAPE_INTERVAL_HOURS ?? 24;
  const shopeeIntervalMs = shopeeIntervalHours * 60 * 60 * 1000;

  // Run initial scrape after 5 minutes (to let server start fully)
  setTimeout(() => {
    console.log('[Server] Menjalankan scraping Shopee UMKM awal...');
    runFullShopeeIngestion().catch((err) =>
      console.error(`[Server] Gagal scraping Shopee UMKM awal: ${err.message}`)
    );
  }, 5 * 60 * 1000);

  // Then run on interval
  setInterval(() => {
    console.log('[Server] Menjalankan scraping Shopee UMKM berkala...');
    runFullShopeeIngestion().catch((err) =>
      console.error(`[Server] Gagal scraping Shopee UMKM berkala: ${err.message}`)
    );
  }, shopeeIntervalMs);

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n[Server] Menerima SIGINT, menutup koneksi...');
    await closeIngestion();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\n[Server] Menerima SIGTERM, menutup koneksi...');
    await closeIngestion();
    process.exit(0);
  });
});
