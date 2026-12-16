import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import https from 'https';
import axios from 'axios';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const apiBase = (process.env.PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api/v1').replace(/\/$/, '');
const imageAgent = new https.Agent({ rejectUnauthorized: false });

type SourceInfographic = {
  fileName: string;
  sourceUrl: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
};

const infographics: SourceInfographic[] = [
  {
    fileName: '1771558494.jpg',
    sourceUrl: 'https://kamasuta.malangkab.go.id/img-infografis/1771558494.jpg',
    title: 'Penerapan Regresi LASSO untuk Analisis Faktor Stunting di Kabupaten Malang',
    description:
      'Membandingkan regresi linier berganda dan LASSO untuk menganalisis faktor stunting di Kabupaten Malang. Infografis memuat jumlah balita pendek pada 2023–2024 dan faktor yang disorot, termasuk berat badan lahir rendah.',
    category: 'Kesehatan',
    tags: ['Stunting', 'Regresi LASSO', 'Multikolinearitas', 'Balita', 'Kesehatan', 'Kabupaten Malang'],
  },
  {
    fileName: '1771558763.jpg',
    sourceUrl: 'https://kamasuta.malangkab.go.id/img-infografis/1771558763.jpg',
    title: 'Clustering Kecamatan Berdasarkan Masalah Gizi Balita dengan K-Means',
    description:
      'Menampilkan pengelompokan kecamatan di Kabupaten Malang berdasarkan indikator balita kurang berat badan dan kurang tinggi badan menggunakan K-Means, melalui peta, grafik jumlah anggota cluster, dan tabel hasil.',
    category: 'Kesehatan',
    tags: ['Gizi Balita', 'K-Means', 'Clustering', 'Kurang Berat Badan', 'Kurang Tinggi Badan', 'Kecamatan'],
  },
  {
    fileName: '1771558810.jpg',
    sourceUrl: 'https://kamasuta.malangkab.go.id/img-infografis/1771558810.jpg',
    title: 'Deteksi Anomali Data Lingkungan dengan Isolation Forest',
    description:
      'Merangkum deteksi anomali pada data lingkungan Dinas Lingkungan Hidup Kabupaten Malang periode 2019–2024 menggunakan Isolation Forest, termasuk tahun yang ditandai sebagai anomali dan saran pemeriksaan kualitas data.',
    category: 'Lingkungan',
    tags: ['Lingkungan', 'Isolation Forest', 'Deteksi Anomali', 'Kualitas Data', 'DLH', 'Kabupaten Malang'],
  },
  {
    fileName: '1771558843.jpg',
    sourceUrl: 'https://kamasuta.malangkab.go.id/img-infografis/1771558843.jpg',
    title: 'Pemodelan Regresi Binomial Negatif untuk Analisis DBD di Kabupaten Malang',
    description:
      'Memuat peta sebaran kasus DBD tahun 2024 dan analisis faktor terkait menggunakan Regresi Binomial Negatif. Infografis juga merangkum informasi penyakit DBD dan langkah pencegahan 3M.',
    category: 'Kesehatan',
    tags: ['DBD', 'Demam Berdarah', 'Regresi Binomial Negatif', 'Peta Sebaran', 'Pencegahan 3M', 'Kesehatan'],
  },
  {
    fileName: '1771558892.jpg',
    sourceUrl: 'https://kamasuta.malangkab.go.id/img-infografis/1771558892.jpg',
    title: 'Faktor Penentu Unmet Need Keluarga Berencana di Kabupaten Malang',
    description:
      'Merangkum analisis unmet need keluarga berencana di Kabupaten Malang dengan Regresi Binomial Negatif. Infografis membandingkan faktor kependudukan dan program KB serta menyoroti jumlah pasangan usia subur.',
    category: 'Kesehatan',
    tags: ['Unmet Need', 'Keluarga Berencana', 'Regresi Binomial Negatif', 'Pasangan Usia Subur', 'Kependudukan', 'Kabupaten Malang'],
  },
];

async function downloadImage(item: SourceInfographic): Promise<Buffer> {
  const response = await axios.get<ArrayBuffer>(item.sourceUrl, {
    responseType: 'arraybuffer',
    timeout: 45_000,
    httpsAgent: imageAgent,
  });
  if (response.status !== 200) throw new Error(`Gagal mengunduh ${item.fileName}: HTTP ${response.status}`);
  const bytes = Buffer.from(response.data);
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg) throw new Error(`Sumber ${item.fileName} tidak mengembalikan gambar JPEG yang valid.`);
  if (bytes.length > 4 * 1024 * 1024) throw new Error(`Ukuran ${item.fileName} melebihi batas 4 MB.`);
  return bytes;
}

async function main(): Promise<void> {
  // Fetch and validate every source before touching the existing database records.
  const downloaded = await Promise.all(infographics.map(async (item) => ({ item, bytes: await downloadImage(item) })));

  await prisma.$transaction(async (tx) => {
    await tx.infographic.deleteMany();
    await tx.infographicImage.deleteMany();

    for (const { item, bytes } of downloaded) {
      const imageId = randomUUID();
      const imageUrl = `${apiBase}/infographics/images/${imageId}`;

      await tx.infographicImage.create({
        data: {
          id: imageId,
          fileName: item.fileName,
          mimeType: 'image/jpeg',
          data: bytes,
        },
      });

      await tx.infographic.create({
        data: {
          title: item.title,
          description: `${item.description} Sumber gambar: ${item.sourceUrl} (diakses 16 Desember 2026).`,
          imageUrls: [imageUrl],
          category: item.category,
          tags: item.tags,
          isPublished: true,
        },
      });
    }
  });

  const [saved, images] = await Promise.all([
    prisma.infographic.findMany({ orderBy: { id: 'asc' } }),
    prisma.infographicImage.findMany({ select: { mimeType: true, data: true } }),
  ]);
  if (saved.length !== infographics.length || images.length !== infographics.length) {
    throw new Error(`Verifikasi gagal: ditemukan ${saved.length} infografis dan ${images.length} aset gambar.`);
  }
  if (saved.some((item) => !item.isPublished || item.imageUrls.length !== 1 || item.tags.length === 0)) {
    throw new Error('Verifikasi gagal: ada entri yang tidak terpublikasi atau metadata/gambarnya tidak lengkap.');
  }
  if (images.some((image) => image.mimeType !== 'image/jpeg' || image.data.length === 0)) {
    throw new Error('Verifikasi gagal: ada aset JPEG kosong atau memiliki MIME type yang salah.');
  }

  console.log(`Verified replacement: ${saved.length} published KAMASUTA infographics with ${images.length} stored JPEG assets.`);
  for (const item of saved) console.log(`- ${item.title} | ${item.category} | ${item.tags.join(', ')}`);
}

main()
  .catch((error: unknown) => {
    const cause = (error as { cause?: unknown } | null)?.cause;
    const detail = error instanceof Error ? error.message : 'Unknown error.';
    const causeDetail = cause instanceof Error ? ` Penyebab: ${cause.message}` : '';
    console.error('KAMASUTA infographic seed failed:', `${detail}${causeDetail}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
