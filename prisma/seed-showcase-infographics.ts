import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const apiBase = (process.env.PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api/v1').replace(/\/$/, '');
const sourceUrl = 'https://kamasuta.malangkab.go.id/';
const snapshotDate = '15 Desember 2026';

type CategoryCount = { name: string; count: number };
type ShowcaseItem = {
  id: number;
  imageId: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  eyebrow: string;
  accent: string;
  highlight: string;
  stats: { label: string; value: string }[];
  categories: CategoryCount[];
};

const items: ShowcaseItem[] = [
  {
    id: 1,
    imageId: 'a760a9a5-38bf-4ee0-9714-8a2d1cb0b001',
    title: 'Potret Katalog Data KAMASUTA',
    description: 'Ringkasan jumlah data pada 16 kategori yang ditampilkan di halaman utama KAMASUTA Bertali. Kecamatan menjadi kategori dengan entri terbanyak pada snapshot ini.',
    category: 'Pemerintahan',
    tags: ['KAMASUTA', 'Katalog Data', 'Kabupaten Malang'],
    eyebrow: 'KAMASUTA BERTALI · RINGKASAN KATALOG',
    accent: '#147d73',
    highlight: '16 kategori data',
    stats: [
      { label: 'Total entri kategori', value: '4.844' },
      { label: 'Kategori terbanyak', value: 'Kecamatan · 1.648' },
      { label: 'Snapshot sumber', value: snapshotDate },
    ],
    categories: [
      { name: 'Kecamatan', count: 1648 },
      { name: 'Pemerintahan', count: 547 },
      { name: 'Transportasi, komunikasi & pariwisata', count: 379 },
      { name: 'Pertanian, peternakan & pangan', count: 378 },
      { name: 'Sosial', count: 373 },
      { name: 'Kesehatan', count: 334 },
    ],
  },
  {
    id: 2,
    imageId: 'a760a9a5-38bf-4ee0-9714-8a2d1cb0b002',
    title: 'Data Wilayah Kabupaten Malang',
    description: 'Perbandingan jumlah entri kategori Kecamatan, Kelurahan, dan Geografis sebagaimana tercantum pada katalog publik KAMASUTA Bertali.',
    category: 'Geografis',
    tags: ['Wilayah', 'Kecamatan', 'Kelurahan', 'Geografis'],
    eyebrow: 'KAMASUTA BERTALI · DATA WILAYAH',
    accent: '#b95a35',
    highlight: 'Kecamatan · 1.648 entri',
    stats: [
      { label: 'Kecamatan', value: '1.648' },
      { label: 'Kelurahan', value: '185' },
      { label: 'Geografis', value: '3' },
    ],
    categories: [
      { name: 'Kecamatan', count: 1648 },
      { name: 'Kelurahan', count: 185 },
      { name: 'Geografis', count: 3 },
    ],
  },
  {
    id: 3,
    imageId: 'a760a9a5-38bf-4ee0-9714-8a2d1cb0b003',
    title: 'Data Sektoral dan Layanan Publik',
    description: 'Cuplikan kategori sektoral KAMASUTA yang mencakup pendidikan, kesehatan, sosial, kependudukan, pertanian, lingkungan, serta keuangan dan harga.',
    category: 'Sosial',
    tags: ['Sektoral', 'Pendidikan', 'Kesehatan', 'Pertanian', 'Lingkungan'],
    eyebrow: 'KAMASUTA BERTALI · DATA SEKTORAL',
    accent: '#566caa',
    highlight: 'Sosial · 373 entri',
    stats: [
      { label: 'Kesehatan', value: '334' },
      { label: 'Pendidikan', value: '316' },
      { label: 'Pertanian, peternakan & pangan', value: '378' },
    ],
    categories: [
      { name: 'Sosial', count: 373 },
      { name: 'Pertanian, peternakan & pangan', count: 378 },
      { name: 'Kesehatan', count: 334 },
      { name: 'Pendidikan', count: 316 },
      { name: 'Lingkungan', count: 262 },
      { name: 'Keuangan & harga', count: 163 },
      { name: 'Penduduk & tenaga kerja', count: 141 },
    ],
  },
];

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]!);
}

function wrapLabel(label: string, max = 34): string[] {
  const words = label.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > max && line) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

function makeSvg(item: ShowcaseItem): string {
  const top = Math.max(...item.categories.map(({ count }) => count));
  const rowGap = item.categories.length > 5 ? 78 : 112;
  const chartStart = 425;
  const rows = item.categories.map((entry, index) => {
    const y = chartStart + index * rowGap;
    const lines = wrapLabel(entry.name, 33);
    const label = lines.map((line, lineIndex) =>
      `<text x="112" y="${y + lineIndex * 27}" class="label">${escapeXml(line)}</text>`,
    ).join('');
    const barWidth = Math.round((entry.count / top) * 765);
    return `${label}<rect x="620" y="${y - 26}" width="780" height="20" rx="10" fill="#e9eeeb"/><rect x="620" y="${y - 26}" width="${barWidth}" height="20" rx="10" fill="${item.accent}"/><text x="1430" y="${y - 8}" text-anchor="end" class="value">${entry.count.toLocaleString('id-ID')}</text>`;
  }).join('\n');

  const stats = item.stats.map((stat, index) => {
    const x = 112 + index * 480;
    const fontSize = stat.value.length > 25 ? 19 : stat.value.length > 18 ? 22 : 25;
    return `<rect x="${x}" y="220" width="448" height="126" rx="22" fill="#ffffff" stroke="#e5e9e6"/><text x="${x + 28}" y="266" class="stat-label">${escapeXml(stat.label)}</text><text x="${x + 28}" y="315" font-size="${fontSize}" font-weight="750" class="stat-value">${escapeXml(stat.value)}</text>`;
  }).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100" viewBox="0 0 1600 1100" role="img" aria-labelledby="title description">
  <title id="title">${escapeXml(item.title)}</title><desc id="description">Infografis dibuat untuk showcase PortalData dari jumlah kategori data yang terlihat pada halaman KAMASUTA Bertali.</desc>
  <rect width="1600" height="1100" rx="36" fill="#f5f6f2"/><rect x="0" y="0" width="1600" height="18" fill="${item.accent}"/>
  <text x="112" y="92" class="eyebrow">${escapeXml(item.eyebrow)}</text>
  <text x="112" y="160" class="title">${escapeXml(item.title)}</text>
  <text x="112" y="198" class="subtitle">Kabupaten Malang · angka kategori pada katalog publik</text>
  ${stats}
  <text x="112" y="392" class="section">Jumlah data menurut kategori</text>
  <text x="1430" y="392" text-anchor="end" class="hint">${escapeXml(item.highlight)}</text>
  ${rows}
  <line x1="112" y1="1010" x2="1488" y2="1010" stroke="#dce2de"/>
  <text x="112" y="1050" class="source">Sumber: KAMASUTA Bertali · ${snapshotDate}</text>
  <text x="1488" y="1050" text-anchor="end" class="source">Visualisasi showcase PortalData · bukan aset resmi KAMASUTA</text>
  <style>
    text{font-family:Inter,Arial,sans-serif;fill:#172a2d}.eyebrow{font-size:18px;font-weight:700;letter-spacing:3px;fill:${item.accent}}
    .title{font-size:47px;font-weight:750;letter-spacing:-1.6px}.subtitle{font-size:21px;fill:#647473}
    .stat-label{font-size:17px;font-weight:600;fill:#657472}.stat-value{font-size:25px;font-weight:750}
    .section{font-size:25px;font-weight:720}.hint{font-size:16px;font-weight:650;fill:${item.accent}}
    .label{font-size:17px;font-weight:600;fill:#3c4e4c}.value{font-size:17px;font-weight:750}
    .source{font-size:14px;fill:#72807d}
  </style>
</svg>`;
}

async function main() {
  for (const item of items) {
    const imageUrl = `${apiBase}/infographics/images/${item.imageId}`;
    await prisma.infographicImage.upsert({
      where: { id: item.imageId },
      update: {
        fileName: `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`,
        mimeType: 'image/svg+xml',
        data: Buffer.from(makeSvg(item), 'utf8'),
      },
      create: {
        id: item.imageId,
        fileName: `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`,
        mimeType: 'image/svg+xml',
        data: Buffer.from(makeSvg(item), 'utf8'),
      },
    });

    const existing = await prisma.infographic.findFirst({ where: { title: item.title }, select: { id: true } });
    const data = {
      title: item.title,
      description: `${item.description} Sumber: ${sourceUrl} (diakses ${snapshotDate}).`,
      imageUrls: [imageUrl],
      category: item.category,
      tags: item.tags,
      isPublished: true,
    };
    if (existing) {
      await prisma.infographic.update({ where: { id: existing.id }, data });
    } else {
      await prisma.infographic.create({ data });
    }
  }

  const saved = await prisma.infographic.findMany({
    where: { title: { in: items.map(({ title }) => title) } },
    select: { title: true, imageUrls: true, isPublished: true },
  });
  const images = await prisma.infographicImage.findMany({
    where: { id: { in: items.map(({ imageId }) => imageId) } },
    select: { id: true, mimeType: true, data: true },
  });
  if (saved.length !== items.length || images.length !== items.length || saved.some((item) => !item.isPublished || item.imageUrls.length !== 1)) {
    throw new Error('Verifikasi entri atau gambar showcase tidak lengkap.');
  }

  console.log(`Verified ${saved.length} published showcase infographics and ${images.length} stored image assets.`);
  for (const item of saved) {
    const url = item.imageUrls[0];
    const imageId = url?.match(/\/images\/([0-9a-f-]{36})/)?.[1];
    const image = images.find(({ id }) => id === imageId);
    if (!image || image.mimeType !== 'image/svg+xml' || image.data.length === 0) {
      throw new Error(`Aset gambar tidak valid untuk: ${item.title}`);
    }
    console.log(`- ${item.title} (${image.mimeType}, ${image.data.length} bytes)`);
  }
}

main()
  .catch((error: unknown) => {
    console.error('Showcase infographic seed failed:', error instanceof Error ? error.message : 'Unknown error.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
