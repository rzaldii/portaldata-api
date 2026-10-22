import { PrismaClient } from '@prisma/client';
import { seedPublications } from './seeds/publication.seed';
import { seedUmkm } from './seeds/umkm.seed';

async function main() {
  const prisma = new PrismaClient();

  try {
    // Order seeding if dependencies exist
    await seedPublications(prisma);
    await seedUmkm(prisma);
    // Add more seeder imports and calls here
    console.log('All seeders executed successfully.');
  } catch (e) {
    console.error('Seeding error:', e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
