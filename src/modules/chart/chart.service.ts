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
  const totalTahun = new Set(tahunNums).size;
  const avgPerKategori = kategoriSet.size > 0 ? Math.round(totalDataset / kategoriSet.size) : 0;
  return {
    totalDataset,
    totalKategori: kategoriSet.size,
    totalTahun,
    totalSumberData: sumberSet.size,
    tahunTerlama,
    tahunTerbaru,
    narrative:
      `Portal Data Kabupaten Malang saat ini menghimpun sebanyak ${totalDataset.toLocaleString('id-ID')} dataset yang tersebar di ${kategoriSet.size.toLocaleString('id-ID')} kategori tematik dengan rata-rata sekitar ${avgPerKategori.toLocaleString('id-ID')} dataset per kategori. ` +
      `Seluruh data tersebut bersumber dari ${sumberSet.size.toLocaleString('id-ID')} instansi atau Organisasi Perangkat Daerah (OPD) penghasil data. ` +
      `Dari sisi cakupan waktu, koleksi dataset yang tersedia mencakup ${totalTahun.toLocaleString('id-ID')} periode tahunan, mulai dari tahun ${tahunTerlama ?? '-'} hingga tahun ${tahunTerbaru ?? '-'}.`,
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
  const kategoriLabel = kategoriId && filtered[0]?.kategori ? filtered[0].kategori : null;
  const filterDesc = [
    tahun ? `tahun ${tahun}` : null,
    kategoriId ? (kategoriLabel ? `kategori ${kategoriLabel}` : `kategori terpilih`) : null,
  ]
    .filter(Boolean)
    .join(' dan ');
  const scope = filterDesc ? `pada filter ${filterDesc}` : 'secara keseluruhan';

  if (total === 0) {
    return `Berdasarkan data ${scope}, belum ditemukan dataset yang tercatat di Portal Data Kabupaten Malang. Anda dapat mencoba memilih kombinasi filter tahun atau kategori lain untuk melihat ringkasan statistik dan distribusi data yang tersedia.`;
  }

  const kategoriMap = new Map<string, number>();
  const sumberMap = new Map<string, number>();
  for (const it of filtered) {
    const k = it.kategori || 'Tanpa Kategori';
    kategoriMap.set(k, (kategoriMap.get(k) || 0) + 1);
    const s = it.sumberData || 'Tanpa OPD';
    sumberMap.set(s, (sumberMap.get(s) || 0) + 1);
  }

  const sortedKategori = Array.from(kategoriMap.entries()).sort((a, b) => b[1] - a[1]);
  const topKategori = sortedKategori[0];
  const secondKategori = sortedKategori[1];

  const sortedSumber = Array.from(sumberMap.entries()).sort((a, b) => b[1] - a[1]);
  const topSumber = sortedSumber[0];

  const tahunNums = filtered.map((i) => Number(i.tahun)).filter((t) => !isNaN(t) && t > 0);
  const byYear = new Map<number, number>();
  for (const t of tahunNums) byYear.set(t, (byYear.get(t) || 0) + 1);
  const sortedYears = Array.from(byYear.entries()).sort((a, b) => a[0] - b[0]);

  const fmt = (n: number): string => n.toLocaleString('id-ID');
  const pct = (part: number, whole: number): string => ((part / whole) * 100).toFixed(1).replace('.', ',');

  const introSentence = `Berdasarkan analisis data ${scope}, tercatat sebanyak ${fmt(total)} dataset yang tersebar di ${fmt(kategoriMap.size)} kategori dan dihimpun dari ${fmt(sumberMap.size)} instansi atau OPD sumber data.`;

  let kategoriSentence = '';
  if (topKategori) {
    if (sortedKategori.length > 1 && secondKategori) {
      kategoriSentence = ` Kategori dengan kontribusi terbesar adalah ${topKategori[0]} sebanyak ${fmt(topKategori[1])} dataset (${pct(topKategori[1], total)}% dari total), diikuti oleh ${secondKategori[0]} dengan ${fmt(secondKategori[1])} dataset (${pct(secondKategori[1], total)}%).`;
    } else {
      kategoriSentence = ` Seluruh dataset dalam cakupan ini berada pada kategori ${topKategori[0]} (${fmt(topKategori[1])} dataset).`;
    }
  }

  const sumberSentence = topSumber
    ? ` Dari sisi produsen data, kontributor paling aktif adalah ${topSumber[0]} yang menyumbang ${fmt(topSumber[1])} dataset atau sekitar ${pct(topSumber[1], total)}% dari keseluruhan data.`
    : '';

  let trendSentence = '';
  if (sortedYears.length >= 2) {
    const [firstYear, firstCount] = sortedYears[0];
    const [lastYear, lastCount] = sortedYears[sortedYears.length - 1];
    const peakYearEntry = Array.from(byYear.entries()).sort((a, b) => b[1] - a[1])[0];
    const trend = lastCount > firstCount ? 'meningkat' : lastCount < firstCount ? 'menurun' : 'stabil';
    const avgPerYear = Math.round(total / sortedYears.length);
    const diffText =
      firstCount > 0 && lastCount !== firstCount
        ? ` (${lastCount > firstCount ? '+' : ''}${pct(lastCount - firstCount, firstCount)}% dibanding tahun awal)`
        : '';

    trendSentence = ` Jika dilihat dari perkembangan tahunan pada rentang ${firstYear} hingga ${lastYear}, tren publikasi dataset cenderung ${trend} dari ${fmt(firstCount)} dataset menjadi ${fmt(lastCount)} dataset${diffText}, dengan puncak publikasi terjadi pada tahun ${peakYearEntry[0]} sebanyak ${fmt(peakYearEntry[1])} dataset dan rata-rata ${fmt(avgPerYear)} dataset per tahun.`;
  } else if (sortedYears.length === 1) {
    const [onlyYear, onlyCount] = sortedYears[0];
    trendSentence = ` Seluruh ${fmt(onlyCount)} dataset pada ringkasan ini tercatat pada periode tahun ${onlyYear}.`;
  }

  return `${introSentence}${kategoriSentence}${sumberSentence}${trendSentence}`;
}