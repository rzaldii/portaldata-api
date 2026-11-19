import { getDatasetList, getKategoriList } from '../modules/dataset/dataset.service';

async function verify() {
  console.log('=== VERIFIKASI PENCARIAN DATASET ===\n');

  // Test 1: Browsing Default tanpa search
  console.log('Test 1: GET /api/v1/datasets?page=1&perPage=30 (Tanpa Filter)');
  const t1Start = Date.now();
  const res1 = await getDatasetList({ page: '1', perPage: '30' });
  const t1End = Date.now();
  console.log(`- Response time: ${t1End - t1Start} ms`);
  console.log(`- Data count: ${res1.data.length}`);
  console.log(`- Meta total: ${res1.meta.total}`);
  console.log(`- Meta totalPages: ${res1.meta.totalPages}`);
  console.log(`- Sample judul [0]: "${res1.data[0]?.judul}"`);
  console.log(`- Sample judul [29]: "${res1.data[29]?.judul}"`);

  if (res1.data.length !== 30 || res1.meta.total < 18000) {
    throw new Error('Test 1 Gagal: Data length atau total tidak sesuai');
  }
  console.log('-> Test 1 PASSED!\n');

  // Test 2: Search dengan pagination page 1 vs page 2
  const keyword = 'kesehatan';
  console.log(`Test 2: Pencarian kata kunci "${keyword}" (Page 1 vs Page 2)`);
  const t2Start = Date.now();
  const searchPage1 = await getDatasetList({ search: keyword, page: '1', perPage: '30' });
  const t2End = Date.now();

  console.log(`- Search Page 1 Response time: ${t2End - t2Start} ms`);
  console.log(`- Search Page 1 items: ${searchPage1.data.length}`);
  console.log(`- Search total matches: ${searchPage1.meta.total}`);
  console.log(`- Search total pages: ${searchPage1.meta.totalPages}`);

  if (searchPage1.meta.total <= 30) {
    throw new Error(`Test 2 Gagal: Total pencarian "${keyword}" harus lebih dari 30 agar dapat menguji data ke-31 dst`);
  }

  const searchPage2 = await getDatasetList({ search: keyword, page: '2', perPage: '30' });
  console.log(`- Search Page 2 items: ${searchPage2.data.length}`);
  console.log(`- Search Page 2 first item: "${searchPage2.data[0]?.judul}" (ID: ${searchPage2.data[0]?.id})`);

  // Pastikan data di page 2 adalah data urutan 31-60, dan tidak ada duplikasi ID dengan page 1
  const page1Ids = new Set(searchPage1.data.map((d) => d.id));
  const overlap = searchPage2.data.filter((d) => page1Ids.has(d.id));
  if (overlap.length > 0) {
    throw new Error(`Test 2 Gagal: Ada data yang tumpang tindih antara page 1 dan page 2 (${overlap.length} items)`);
  }

  // Pastikan semua item di page 1 & page 2 benar-benar mengandung kata kunci (di judul, opd, atau sumberData)
  for (const item of [...searchPage1.data, ...searchPage2.data]) {
    const match =
      item.judul.toLowerCase().includes(keyword) ||
      item.opd.toLowerCase().includes(keyword) ||
      item.sumberData.toLowerCase().includes(keyword);
    if (!match) {
      throw new Error(`Test 2 Gagal: Item "${item.judul}" tidak mengandung keyword "${keyword}"`);
    }
  }
  console.log('-> Test 2 PASSED: Semua data cocok, page 2 membaca data 31-60 dengan sempurna tanpa duplikasi!\n');

  // Test 3: Filter Tahun
  console.log('Test 3: Filter Tahun 2026');
  const resTahun = await getDatasetList({ tahun: '2026', page: '1', perPage: '10' });
  console.log(`- Total tahun 2026: ${resTahun.meta.total}`);
  console.log(`- Sample tahun: ${resTahun.data.map((d) => d.tahun).join(', ')}`);
  for (const item of resTahun.data) {
    if (String(item.tahun) !== '2026') {
      throw new Error(`Test 3 Gagal: Ada data bukan tahun 2026: ${item.tahun}`);
    }
  }
  console.log('-> Test 3 PASSED!\n');

  // Test 4: Kombinasi Search + Tahun
  console.log('Test 4: Kombinasi Search "kesehatan" + Tahun 2024');
  const resCombo = await getDatasetList({ search: 'kesehatan', tahun: '2024', page: '1', perPage: '10' });
  console.log(`- Total matches kombinasi: ${resCombo.meta.total}`);
  console.log(`- Returned items: ${resCombo.data.length}`);
  for (const item of resCombo.data) {
    const hasKeyword =
      item.judul.toLowerCase().includes('kesehatan') ||
      item.opd.toLowerCase().includes('kesehatan') ||
      item.sumberData.toLowerCase().includes('kesehatan');
    if (!hasKeyword || String(item.tahun) !== '2024') {
      throw new Error(`Test 4 Gagal: Kombinasi filter tidak sesuai`);
    }
  }
  console.log('-> Test 4 PASSED!\n');

  // Test 5: Filter Kategori (kategoriId)
  console.log('Test 5: Filter Kategori (kategoriId)');
  const categories = await getKategoriList();
  console.log(`- Total kategori tersedia: ${categories.length}`);
  if (categories.length > 0) {
    const firstKat = categories[0];
    const resKat = await getDatasetList({ kategoriId: String(firstKat.id), page: '1', perPage: '10' });
    console.log(`- Kategori tested: "${firstKat.nama}" (ID: ${firstKat.id}), Total dataset: ${resKat.meta.total}`);
    for (const item of resKat.data) {
      if (item.kategoriId !== firstKat.id) {
        throw new Error(`Test 5 Gagal: Ada item dengan kategoriId bukan ${firstKat.id}: ${item.kategoriId}`);
      }
    }
  }
  console.log('-> Test 5 PASSED!\n');

  console.log('=== SEMUA PENGUJIAN BERHASIL 100% ===');
}

verify().catch((err) => {
  console.error('VERIFIKASI GAGAL:', err);
  process.exit(1);
});
