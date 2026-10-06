import fs from 'fs';
import path from 'path';
import kamasutaClient from '../modules/kamasuta/kamasuta.client';
import { mapJudulToListItem } from '../modules/dataset/dataset.mapper';
import type { AxiosResponse } from 'axios';
import type { KamasutaJudulListResponse, KamasutaJudulItem } from '../modules/kamasuta/kamasuta.types';

async function generateSnapshot() {
  console.log('Generating initial dataset cache snapshot from Kamasuta...');
  const pageSize = 5000;
  const start = Date.now();

  const firstRes = await kamasutaClient.get<KamasutaJudulListResponse>('/judul-list', {
    params: { page: 1, per_page: pageSize },
  });

  const total = firstRes.data.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);
  console.log(`Total upstream datasets: ${total}, total batch pages: ${totalPages}`);

  const rawItems: KamasutaJudulItem[] = [...(firstRes.data.data ?? [])];

  const fetchPromises: Promise<AxiosResponse<KamasutaJudulListResponse>>[] = [];
  for (let p = 2; p <= totalPages; p++) {
    fetchPromises.push(
      kamasutaClient.get<KamasutaJudulListResponse>('/judul-list', {
        params: { page: p, per_page: pageSize },
      })
    );
  }

  const results = await Promise.all(fetchPromises);
  for (const res of results) {
    if (res.data?.data) {
      rawItems.push(...res.data.data);
    }
  }

  console.log(`Fetched all raw datasets: ${rawItems.length} items in ${((Date.now() - start) / 1000).toFixed(1)}s`);

  const mapped = rawItems.map(mapJudulToListItem);

  const outputPath = path.resolve(process.cwd(), 'data', 'datasets-cache.json');
  fs.writeFileSync(outputPath, JSON.stringify(mapped), 'utf8');

  console.log(`Snapshot saved to ${outputPath} (${(fs.statSync(outputPath).size / 1024 / 1024).toFixed(2)} MB)`);
}

generateSnapshot().catch((err) => {
  console.error('Failed to generate snapshot:', err);
  process.exit(1);
});
