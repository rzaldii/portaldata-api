require('dotenv/config');
require('ts-node/register');
process.env.SHOPEE_SEARCH_QUERIES = 'UMKM Malang,UMKM Kabupaten Malang,UMKM Jawa Timur';
const { runFullShopeeIngestion, closeIngestion } = require('./src/modules/dashboard/umkm/ingestion');
const { closeDbPool } = require('./src/config/database');

(async () => {
  try {
    const runs = await runFullShopeeIngestion();
    console.log('FULL_INGESTION_RESULT=' + JSON.stringify(runs.map(({ id, search_query, status, pages_scraped, stores_found, products_found, stores_upserted, stores_updated, products_upserted, products_updated, error_message }) => ({ id, search_query, status, pages_scraped, stores_found, products_found, stores_upserted, stores_updated, products_upserted, products_updated, error_message }))));
    if (runs.some(run => run.status === 'failed' || run.status === 'partial')) process.exitCode = 1;
  } catch (error) {
    console.error('Full ingestion failed:', error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  } finally {
    await closeIngestion();
    await closeDbPool();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });