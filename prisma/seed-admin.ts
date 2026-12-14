import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const email = (process.env.ADMIN_BOOTSTRAP_EMAIL ?? 'admin@malangkab.go.id').trim().toLowerCase();
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

if (!password) {
  throw new Error('Set ADMIN_BOOTSTRAP_PASSWORD sebelum menjalankan seed admin.');
}

const prisma = new PrismaClient();

async function main(adminPassword: string) {
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const user = await prisma.adminUser.upsert({
    where: { email },
    update: { password: passwordHash, role: 'admin' },
    create: {
      email,
      password: passwordHash,
      name: 'Administrator Diskominfo',
      role: 'admin',
    },
    select: { id: true, email: true, role: true },
  });

  console.log(`Akun admin berhasil disiapkan: ${user.email} (ID ${user.id}).`);
}

main(password)
  .catch((error: unknown) => {
    console.error('Gagal menyiapkan akun admin:', error instanceof Error ? error.message : 'Kesalahan tidak diketahui.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
