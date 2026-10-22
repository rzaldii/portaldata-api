import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

export async function seedUmkm(prisma: PrismaClient) {
  console.log('Seeding UMKM products and stores...');

  // Products
  const productsPath = path.join(__dirname, '../../data/umkm-products.json');
  if (fs.existsSync(productsPath)) {
    const rawProducts = JSON.parse(fs.readFileSync(productsPath, 'utf-8')) as unknown[];
    const batchSize = 500;
    for (let i = 0; i < rawProducts.length; i += batchSize) {
      const batch = rawProducts.slice(i, i + batchSize).map((item) => {
        const p = item as Record<string, unknown>;
        return {
          productUrl: String(p.productUrl || p.product_url || ''),
          imageUrl: (p.imageUrl || p.image_url || null) as string | null,
          productName: String(p.productName || p.product_name || ''),
          price: BigInt(p.price ? Number(p.price) : 0),
          rating: p.rating ? Number(p.rating) : 0.0,
          soldCount: BigInt(p.soldCount || p.sold_count ? Number(p.soldCount || p.sold_count) : 0),
          location: (p.location || null) as string | null,
          storeName: (p.storeName || p.store_name || null) as string | null,
          marketplace: String(p.marketplace || 'Tokopedia'),
        };
      });

      await prisma.umkmProduct.createMany({
        data: batch,
        skipDuplicates: true,
      });
    }
    console.log('UMKM products seeded successfully.');
  }

  // Stores
  const storesPath = path.join(__dirname, '../../data/umkm-stores.json');
  if (fs.existsSync(storesPath)) {
    const rawStores = JSON.parse(fs.readFileSync(storesPath, 'utf-8')) as unknown[];
    const batchSize = 500;
    for (let i = 0; i < rawStores.length; i += batchSize) {
      const batch = rawStores.slice(i, i + batchSize).map((item) => {
        const s = item as Record<string, unknown>;
        return {
          storeUrl: String(s.storeUrl || s.store_url || ''),
          imageUrl: (s.imageUrl || s.image_url || null) as string | null,
          storeName: String(s.storeName || s.store_name || ''),
          rating: s.rating ? Number(s.rating) : 0.0,
          soldCount: BigInt(s.soldCount || s.sold_count ? Number(s.soldCount || s.sold_count) : 0),
          marketplace: String(s.marketplace || 'Tokopedia'),
        };
      });

      await prisma.umkmStore.createMany({
        data: batch,
        skipDuplicates: true,
      });
    }
    console.log('UMKM stores seeded successfully.');
  }
}
