import { PrismaClient } from '@prisma/client';
import { seedPublications } from './seeds/publication.seed';
import { seedUmkm } from './seeds/umkm.seed';
import { seedDashboards } from './seeds/dashboard.seed';

async function main() {
  const prisma = new PrismaClient();

  try {
    await seedPublications(prisma);
    await seedUmkm(prisma);
    await seedDashboards(prisma);
    console.log('All seeders executed successfully.');
  } catch (e) {
    console.error('Seeding error:', e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
