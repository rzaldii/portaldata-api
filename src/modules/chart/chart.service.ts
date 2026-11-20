import { getAllDatasets } from '../dataset/dataset.service';

export interface DatasetStatsSummary {
  totalDataset: number;
  totalKategori: number;
  totalTahun: number;
  totalSumberData: number;
  tahunTerlama: number | null;
  tahunTerbaru: number | null;
  narrative: string;
}

export async function getDatasetStatsSummary(): Promise<DatasetStatsSummary> {
  const items = await getAllDatasets();
  const kategoriSet = new Set(items.map((i) => i.kategori).filter(Boolean));
  const tahunNums = items.map((i) => Number(i.tahun)).filter((t) => !isNaN(t) && t > 0);
  const sumberSet = new Set(items.map((i) => i.sumberData).filter(Boolean));
  const tahunTerlama = tahunNums.length ? Math.min(...tahunNums) : null;
  const tahunTerbaru = tahunNums.length ? Math.max(...tahunNums) : null;
  const totalDataset = items.length;
  return {
    totalDataset,
    totalKategori: kategoriSet.size,
    totalTahun: new Set(tahunNums).size,
    totalSumberData: sumberSet.size,
    tahunTerlama,
    tahunTerbaru,
    narrative: `Total ${totalDataset} dataset tersebar di ${kategoriSet.size} kategori, ${sumberSet.size} sumber data, dan ${new Set(tahunNums).size} tahun (dari ${tahunTerlama ?? '-'} hingga ${tahunTerbaru ?? '-'}).`,
  };
}

export async function getDatasetCountByCategory(tahun?: string): Promise<{ kategoriId: number | null; kategori: string; jumlah: number }[]> {
  const items = await getAllDatasets();
  const filtered = tahun ? items.filter((i) => String(i.tahun) === String(tahun).trim()) : items;
  const map = new Map<string, { kategoriId: number | null; kategori: string; jumlah: number }>();
  for (const it of filtered) {
    const key = it.kategori || 'Tanpa Kategori';
    if (!map.has(key)) map.set(key, { kategoriId: it.kategoriId, kategori: key, jumlah: 0 });
    map.get(key)!.jumlah += 1;
  }
  return Array.from(map.values()).sort((a, b) => b.jumlah - a.jumlah);
}

export async function getDatasetCountByYear(kategoriId?: string): Promise<{ tahun: number; jumlah: number }[]> {
  const items = await getAllDatasets();
  const filtered = kategoriId ? items.filter((i) => i.kategoriId === parseInt(kategoriId, 10)) : items;
  const map = new Map<number, number>();
  for (const it of filtered) {
    const t = Number(it.tahun);
    if (isNaN(t) || t <= 0) continue;
    map.set(t, (map.get(t) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([tahun, jumlah]) => ({ tahun, jumlah }))
    .sort((a, b) => a.tahun - b.tahun);
}

export async function getTopOpd(limit = 10, tahun?: string): Promise<{ sumberData: string; jumlah: number }[]> {
  const items = await getAllDatasets();
  const filtered = tahun ? items.filter((i) => String(i.tahun) === String(tahun).trim()) : items;
  const map = new Map<string, number>();
  for (const it of filtered) {
    const key = it.sumberData || 'Tanpa OPD';
    map.set(key, (map.get(key) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([sumberData, jumlah]) => ({ sumberData, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah)
    .slice(0, Math.min(Math.max(1, limit), 50));
}

export async function getAvailableYears(): Promise<number[]> {
  const items = await getAllDatasets();
  const set = new Set<number>();
  for (const it of items) {
    const t = Number(it.tahun);
    if (!isNaN(t) && t > 0) set.add(t);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export async function getCountBySource(): Promise<{ sumberData: string; jumlah: number }[]> {
  const items = await getAllDatasets();
  const map = new Map<string, number>();
  for (const it of items) {
    const key = it.sumberData || 'Tanpa Sumber';
    map.set(key, (map.get(key) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([sumberData, jumlah]) => ({ sumberData, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah);
}

export async function getDatasetNarrative(tahun?: string, kategoriId?: string): Promise<string> {
  const items = await getAllDatasets();
  let filtered = items;
  if (tahun) filtered = filtered.filter((i) => String(i.tahun) === String(tahun).trim());
  if (kategoriId) filtered = filtered.filter((i) => i.kategoriId === parseInt(kategoriId, 10));
  const total = filtered.length;
  const kategoriMap = new Map<string, number>();
  for (const it of filtered) {
    const k = it.kategori || 'Tanpa Kategori';
    kategoriMap.set(k, (kategoriMap.get(k) || 0) + 1);
  }
  const topKategori = Array.from(kategoriMap.entries()).sort((a, b) => b[1] - a[1])[0];
  const tahunNums = filtered.map((i) => Number(i.tahun)).filter((t) => !isNaN(t) && t > 0);
  const byYear = new Map<number, number>();
  for (const t of tahunNums) byYear.set(t, (byYear.get(t) || 0) + 1);
  const sortedYears = Array.from(byYear.entries()).sort((a, b) => a[0] - b[0]);
  const trend = sortedYears.length >= 2
    ? (sortedYears[sortedYears.length - 1][1] > sortedYears[0][1] ? 'meningkat' : (sortedYears[sortedYears.length - 1][1] < sortedYears[0][1] ? 'menurun' : 'stabil'))
    : 'stabil';
  const filterDesc = [
    tahun ? `tahun ${tahun}` : null,
    kategoriId ? `kategori terpilih` : null,
  ].filter(Boolean).join(' dan ');
  const scope = filterDesc ? `pada filter ${filterDesc}` : 'secara keseluruhan';
  return `Pada data ${scope}, terdapat ${total} dataset. Kategori dengan jumlah terbanyak adalah ${topKategori ? `${topKategori[0]} (${topKategori[1]})` : '-'}. Tren jumlah dataset dari tahun terlama ke terbaru bersifat ${trend}.`;
}