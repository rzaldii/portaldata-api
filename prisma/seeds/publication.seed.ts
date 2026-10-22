import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

export async function seedPublications(prisma: PrismaClient) {
  console.log('Seeding publications...');
  const filePath = path.join(__dirname, '../../data/publications.json');
  if (!fs.existsSync(filePath)) {
    console.log('data/publications.json not found, skipping.');
    return;
  }

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as unknown[];
  const batchSize = 500;
  for (let i = 0; i < raw.length; i += batchSize) {
    const batch = raw.slice(i, i + batchSize).map((item) => {
      const p = item as Record<string, unknown>;
      return {
        fileName: String(p.file_name || p.fileName || ''),
        fileUrl: String(p.file_url || p.fileUrl || ''),
      };
    });
    await prisma.publication.createMany({ data: batch, skipDuplicates: true });
  }
  console.log('Publications seeded successfully.');
}
