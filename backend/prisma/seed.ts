import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Baris instalasi awal: Admin awal belum dibuat (tanpa kata sandi bawaan)
  await prisma.instalasi.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      adminAwalDibuat: false,
      dibuatPada: null,
    },
  });

  // Baris sekolah kosong: wajib dilengkapi Admin di Tahap 2 sebelum cetak PDF di Tahap 5
  await prisma.sekolah.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      nama: null,
      npsn: null,
      alamat: null,
      kabupatenKota: null,
      provinsi: null,
      namaKepalaSekolah: null,
    },
  });

  console.log('Seed awal selesai: instalasi (admin_awal_dibuat=false) dan sekolah (kosong).');
}

main()
  .catch((err) => {
    console.error('Gagal menjalankan seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
