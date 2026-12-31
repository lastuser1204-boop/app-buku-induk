import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { BCRYPT_SALT_ROUNDS } from '../src/common/constants/auth.constants';

const prisma = new PrismaClient();

async function main() {
  // Pastikan ada minimal satu akun Admin (hasil instalasi /setup) agar relasi created_by / updated_by valid
  const admin = await prisma.pengguna.findFirst({
    where: { peran: 'Admin' },
    orderBy: { createdAt: 'asc' },
  });

  if (!admin) {
    console.error(
      'Belum ada akun Admin. Buat akun Admin awal terlebih dahulu melalui /setup sebelum menjalankan seed dummy.',
    );
    process.exit(1);
  }

  console.log(`Menggunakan akun Admin eksisting: @${admin.username} (${admin.nama})`);

  // 1. Profil Sekolah (diisi hanya jika belum diisi, agar tidak menimpa data yang sudah diinput manual)
  const sekolahEksisting = await prisma.sekolah.findUnique({ where: { id: 1 } });
  if (!sekolahEksisting || !sekolahEksisting.nama) {
    await prisma.sekolah.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        nama: 'SMP Negeri 1 Harapan Bangsa',
        npsn: '20403128',
        alamat: 'Jl. Merdeka No. 45, Gondokusuman',
        kabupatenKota: 'Kota Yogyakarta',
        provinsi: 'DI Yogyakarta',
        namaKepalaSekolah: 'Drs. Ahmad Hidayat, M.Pd.',
        nipKepalaSekolah: '196805141994031005',
        telepon: '0274-512345',
        email: 'info@smpn1harapanbangsa.sch.id',
        jenjang: 'SMP',
        updatedById: admin.id,
      },
      update: {
        nama: 'SMP Negeri 1 Harapan Bangsa',
        npsn: '20403128',
        alamat: 'Jl. Merdeka No. 45, Gondokusuman',
        kabupatenKota: 'Kota Yogyakarta',
        provinsi: 'DI Yogyakarta',
        namaKepalaSekolah: 'Drs. Ahmad Hidayat, M.Pd.',
        nipKepalaSekolah: '196805141994031005',
        telepon: '0274-512345',
        email: 'info@smpn1harapanbangsa.sch.id',
        jenjang: 'SMP',
        updatedById: admin.id,
      },
    });
    console.log('✓ Profil sekolah dummy berhasil diisi.');
  } else {
    console.log(`• Profil sekolah sudah terisi ("${sekolahEksisting.nama}"), dilewati.`);
  }

  // 2. Akun Operator dummy (idempoten via upsert username)
  const operatorPassHash = await bcrypt.hash('Operator123!', BCRYPT_SALT_ROUNDS);
  const tempPassHash = await bcrypt.hash('Sementara123!', BCRYPT_SALT_ROUNDS);

  const operators = [
    {
      username: 'operator1',
      nama: 'Siti Rahmawati',
      passwordHash: operatorPassHash,
      aktif: true,
      wajibGantiPassword: false,
    },
    {
      username: 'operator2',
      nama: 'Budi Santoso',
      passwordHash: tempPassHash,
      aktif: true,
      wajibGantiPassword: true, // siap untuk uji alur wajib ganti sandi pasca reset
    },
    {
      username: 'operator_nonaktif',
      nama: 'Dedi Kurniawan',
      passwordHash: operatorPassHash,
      aktif: false, // siap untuk uji penolakan login akun nonaktif
      wajibGantiPassword: false,
    },
  ];

  for (const op of operators) {
    await prisma.pengguna.upsert({
      where: { username: op.username },
      create: {
        nama: op.nama,
        username: op.username,
        passwordHash: op.passwordHash,
        peran: 'Operator',
        aktif: op.aktif,
        wajibGantiPassword: op.wajibGantiPassword,
      },
      update: {},
    });
  }
  console.log('✓ Akun Operator dummy siap (operator1, operator2, operator_nonaktif).');

  // 3. Tahun Pelajaran dummy (4 status: Berjalan, Persiapan, Aktif-koreksi, Ditutup)
  const tahunSudahBerjalan = await prisma.tahunPelajaran.findFirst({
    where: { status: 'Berjalan' },
  });

  const tahunSpecs = [
    {
      nama: '2026/2027',
      status: tahunSudahBerjalan && tahunSudahBerjalan.nama !== '2026/2027' ? 'Persiapan' : 'Berjalan',
      tanggalMulai: new Date('2026-07-13T00:00:00.000Z'),
      tanggalSelesai: new Date('2027-06-19T00:00:00.000Z'),
    },
    {
      nama: '2027/2028',
      status: 'Persiapan',
      tanggalMulai: new Date('2027-07-12T00:00:00.000Z'),
      tanggalSelesai: new Date('2028-06-17T00:00:00.000Z'),
    },
    {
      nama: '2025/2026',
      status: 'Aktif-koreksi',
      tanggalMulai: new Date('2025-07-14T00:00:00.000Z'),
      tanggalSelesai: new Date('2026-06-20T00:00:00.000Z'),
    },
    {
      nama: '2024/2025',
      status: 'Ditutup',
      tanggalMulai: new Date('2024-07-15T00:00:00.000Z'),
      tanggalSelesai: new Date('2025-06-21T00:00:00.000Z'),
    },
  ];

  const tahunMap = new Map<string, string>();
  for (const spec of tahunSpecs) {
    const row = await prisma.tahunPelajaran.upsert({
      where: { nama: spec.nama },
      create: spec,
      update: {},
    });
    tahunMap.set(spec.nama, row.id);
  }
  console.log('✓ 4 Tahun Pelajaran dummy siap (2024/2025 s.d. 2027/2028).');

  // 4. Kelas / Rombel dummy per Tahun Pelajaran
  const kelasSpecs: Array<{
    tahunNama: string;
    namaRombel: string;
    tingkat: number;
    kapasitas: number | null;
    aktif: boolean;
  }> = [
    // 2026/2027 (Berjalan)
    { tahunNama: '2026/2027', namaRombel: '7A', tingkat: 7, kapasitas: 32, aktif: true },
    { tahunNama: '2026/2027', namaRombel: '7B', tingkat: 7, kapasitas: 32, aktif: true },
    { tahunNama: '2026/2027', namaRombel: '8A', tingkat: 8, kapasitas: 32, aktif: true },
    { tahunNama: '2026/2027', namaRombel: '8B', tingkat: 8, kapasitas: 32, aktif: true },
    { tahunNama: '2026/2027', namaRombel: '9A', tingkat: 9, kapasitas: 30, aktif: true },
    { tahunNama: '2026/2027', namaRombel: '9C', tingkat: 9, kapasitas: 30, aktif: false },
    // 2025/2026 (Aktif-koreksi)
    { tahunNama: '2025/2026', namaRombel: '7A', tingkat: 7, kapasitas: 32, aktif: true },
    { tahunNama: '2025/2026', namaRombel: '8A', tingkat: 8, kapasitas: 32, aktif: true },
    { tahunNama: '2025/2026', namaRombel: '9A', tingkat: 9, kapasitas: 30, aktif: true },
    // 2024/2025 (Ditutup)
    { tahunNama: '2024/2025', namaRombel: '7A', tingkat: 7, kapasitas: 32, aktif: true },
    { tahunNama: '2024/2025', namaRombel: '8A', tingkat: 8, kapasitas: 32, aktif: true },
    { tahunNama: '2024/2025', namaRombel: '9A', tingkat: 9, kapasitas: 30, aktif: true },
    // 2027/2028 (Persiapan)
    { tahunNama: '2027/2028', namaRombel: '7A', tingkat: 7, kapasitas: 32, aktif: true },
    { tahunNama: '2027/2028', namaRombel: '7B', tingkat: 7, kapasitas: 32, aktif: true },
  ];

  const kelasMap = new Map<string, string>();
  for (const k of kelasSpecs) {
    const tahunPelajaranId = tahunMap.get(k.tahunNama)!;
    const row = await prisma.kelas.upsert({
      where: {
        tahunPelajaranId_namaRombel: {
          tahunPelajaranId,
          namaRombel: k.namaRombel,
        },
      },
      create: {
        tahunPelajaranId,
        namaRombel: k.namaRombel,
        tingkat: k.tingkat,
        kapasitas: k.kapasitas,
        aktif: k.aktif,
      },
      update: {},
    });
    kelasMap.set(`${k.tahunNama}:${k.namaRombel}`, row.id);
  }
  console.log(`✓ ${kelasSpecs.length} Kelas/Rombel dummy siap.`);

  // 5. Data siswa uji minimal (5 siswa) khusus agar kelas 7A (3 siswa) dan 8A (2 siswa) pada 2026/2027
  //    terisi siswa sehingga aturan "kelas berisi siswa tidak dapat dinonaktifkan" bisa langsung diuji.
  const tp2026Id = tahunMap.get('2026/2027')!;
  const kelas7aId = kelasMap.get('2026/2027:7A')!;
  const kelas8aId = kelasMap.get('2026/2027:8A')!;

  const siswaUji = [
    {
      nis: '20260001',
      nisn: '0131000001',
      namaLengkap: 'Andi Pratama',
      jenisKelamin: 'L',
      tempatLahir: 'Yogyakarta',
      tanggalLahir: new Date('2013-04-12T00:00:00.000Z'),
      tanggalDiterima: new Date('2026-07-13T00:00:00.000Z'),
      kelasSaatDiterima: '7A',
      kelasId: kelas7aId,
    },
    {
      nis: '20260002',
      nisn: '0131000002',
      namaLengkap: 'Nadia Kusuma Putri',
      jenisKelamin: 'P',
      tempatLahir: 'Sleman',
      tanggalLahir: new Date('2013-08-21T00:00:00.000Z'),
      tanggalDiterima: new Date('2026-07-13T00:00:00.000Z'),
      kelasSaatDiterima: '7A',
      kelasId: kelas7aId,
    },
    {
      nis: '20260003',
      nisn: '0131000003',
      namaLengkap: 'Rafi Mahendra',
      jenisKelamin: 'L',
      tempatLahir: 'Bantul',
      tanggalLahir: new Date('2013-11-03T00:00:00.000Z'),
      tanggalDiterima: new Date('2026-07-13T00:00:00.000Z'),
      kelasSaatDiterima: '7A',
      kelasId: kelas7aId,
    },
    {
      nis: '20250001',
      nisn: '0121000001',
      namaLengkap: 'Aulia Rahma Sari',
      jenisKelamin: 'P',
      tempatLahir: 'Yogyakarta',
      tanggalLahir: new Date('2012-02-17T00:00:00.000Z'),
      tanggalDiterima: new Date('2025-07-14T00:00:00.000Z'),
      kelasSaatDiterima: '7A',
      kelasId: kelas8aId,
    },
    {
      nis: '20250002',
      nisn: '0121000002',
      namaLengkap: 'Bagas Wijaya',
      jenisKelamin: 'L',
      tempatLahir: 'Kulon Progo',
      tanggalLahir: new Date('2012-09-29T00:00:00.000Z'),
      tanggalDiterima: new Date('2025-07-14T00:00:00.000Z'),
      kelasSaatDiterima: '7A',
      kelasId: kelas8aId,
    },
  ];

  for (const s of siswaUji) {
    const siswaRow = await prisma.siswa.upsert({
      where: { nis: s.nis },
      create: {
        nis: s.nis,
        nisn: s.nisn,
        namaLengkap: s.namaLengkap,
        jenisKelamin: s.jenisKelamin,
        tempatLahir: s.tempatLahir,
        tanggalLahir: s.tanggalLahir,
        tanggalDiterima: s.tanggalDiterima,
        kelasSaatDiterima: s.kelasSaatDiterima,
        status: 'Aktif',
        createdById: admin.id,
        updatedById: admin.id,
      },
      update: {},
    });

    await prisma.keanggotaanKelas.upsert({
      where: {
        siswaId_tahunPelajaranId: {
          siswaId: siswaRow.id,
          tahunPelajaranId: tp2026Id,
        },
      },
      create: {
        siswaId: siswaRow.id,
        tahunPelajaranId: tp2026Id,
        kelasId: s.kelasId,
        statusKeanggotaan: 'aktif',
        createdById: admin.id,
      },
      update: {},
    });
  }
  console.log('✓ 5 siswa uji minimal terpasang ke kelas 7A (3 siswa) dan 8A (2 siswa) TP 2026/2027.');

  console.log('\nSeed data dummy Tahap 2 selesai!');
}

main()
  .catch((err) => {
    console.error('Gagal menjalankan seed dummy Tahap 2:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
