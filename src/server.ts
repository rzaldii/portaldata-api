import 'dotenv/config';

import app from './app';
// import publicationRouter from './modules/publication/publication.router';
import { config } from './config/env';
import { preloadDatasets, syncDatasetsFromKamasuta } from './modules/dataset/dataset.service';

app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`\n PortalData API berjalan di http://localhost:${config.PORT}`);
  console.log(` Dokumentasi Swagger: http://localhost:${config.PORT}/api-docs`);
  console.log(` Environment: ${config.NODE_ENV}\n`);

  // Preload dataset ke cache memori di latar belakang
  preloadDatasets().catch((err) =>
    console.error(`[Server] Gagal preload dataset: ${err.message}`)
  );

  // Jadwalkan sinkronisasi berkala setiap 60 menit
  setInterval(() => {
    console.log('[Server] Menjalankan sinkronisasi berkala dataset dari Kamasuta...');
    syncDatasetsFromKamasuta().catch((err) =>
      console.error(`[Server] Gagal sinkronisasi berkala dataset: ${err.message}`)
    );
  }, 60 * 60 * 1000);
});
