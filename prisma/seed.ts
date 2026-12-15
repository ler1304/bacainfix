// ============================================================
// Bacain — Database Seeder (Prisma)
// ============================================================
// Jalankan: npx prisma db seed
// Hanya upsert akun demo. Tidak menghapus data apa pun.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding akun demo Bacain...");

  const users = [
    {
      id: "u-admin-001",
      name: "Pustakawan Bacain",
      email: "admin@bacain.com",
      password: "admin123", // In production, hash this using bcrypt
      role: "librarian",
    },
    {
      id: "u-premium-001", // ID lama dipertahankan supaya riwayat log tetap tersambung
      name: "Anggota Demo",
      email: "anggota@bacain.com",
      password: "anggota123",
      role: "member",
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: u,
    });
  }
  console.log(`Selesai: ${users.length} akun demo.`);
}

main()
  .catch((e) => {
    console.error("Seeder gagal:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
