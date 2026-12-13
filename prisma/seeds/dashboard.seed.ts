import { PrismaClient } from '@prisma/client';

const DASHBOARD_DATA = [
  {
    title: 'Panel Harga Komoditas Kabupaten Malang',
    description: 'Visualisasi tren dan perbandingan harga beberapa komoditas.',
    imagePath: 'uploads/dashboards/4c4d5c3030bdd961057ff85aa640b589.jpg',
    url: 'https://siharkepo.malangkab.go.id',
    status: true,
  },
  {
    title: 'Data Stunting pada Balita di Kabupaten Malang',
    description: 'Visualisasi grafik data stunting pada balita di Kabupaten Malang.',
    imagePath: 'uploads/dashboards/2208bf1a010c35b64c49b960b55e700a.jpg',
    url: 'https://dasting.malangkab.go.id',
    status: true,
  },
  {
    title: 'Katalog Produk UMKM Kabupaten Malang',
    description: 'Kumpulan produk dan toko online di Kabupaten Malang yang tersebar di marketplace.',
    imagePath: 'uploads/dashboards/2ea71c1f4bd341663d4de4a5bbf101cb.jpeg',
    url: '/dashboard/katalog-produk-umkm',
    status: true,
  },
];

export async function seedDashboards(prisma: PrismaClient) {
  console.log('Seeding dashboards...');

  for (const dashboard of DASHBOARD_DATA) {
    const existing = await prisma.dashboard.findFirst({
      where: { title: dashboard.title },
    });

    if (!existing) {
      await prisma.dashboard.create({
        data: dashboard,
      });
      console.log(`  Created: ${dashboard.title}`);
    } else {
      console.log(`  Skipped (exists): ${dashboard.title}`);
    }
  }

  console.log('Dashboards seeded successfully.');
}
