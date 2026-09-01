import 'dotenv/config';

import app from './app';
import { config } from './config/env';

app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`\n🚀 PortalData API berjalan di http://localhost:${config.PORT}`);
  console.log(`📄 Dokumentasi Swagger: http://localhost:${config.PORT}/api-docs`);
  console.log(`💡 Environment: ${config.NODE_ENV}\n`);
});
