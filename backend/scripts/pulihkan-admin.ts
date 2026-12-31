import 'dotenv/config';
import * as readline from 'node:readline';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

/**
 * Prosedur pemulihan akun Admin yang hanya dapat dijalankan langsung di server.
 * Sesuai PRD v1.2 bagian 6.1: tidak ada halaman publik pemulihan Admin,
 * dan setiap pemulihan wajib dicatat di log_aktivitas.
 *
 * Penggunaan:
 *   npm run pulihkan-admin -- --username admin
 *   npm run pulihkan-admin -- --username admin --wajib-ganti
 *   ADMIN_RECOVERY_PASSWORD="..." npm run pulihkan-admin -- --username admin
 */
const prisma = new PrismaClient();

const BCRYPT_SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;

function getArgValue(flag: string): string | undefined {
  const args = process.argv.slice(2);
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

function hasFlag(flag: string): boolean {
  return process.argv.slice(2).includes(flag);
}

function askQuestion(query: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    if (hidden && process.stdout.isTTY) {
      const stdout = process.stdout;
      const origWrite = stdout.write.bind(stdout);
      let muted = false;
      (stdout as unknown as { write: typeof process.stdout.write }).write = (
        chunk: string | Uint8Array,
        ...rest: unknown[]
      ) => {
        if (muted) {
          return true;
        }
        return (origWrite as (...a: unknown[]) => boolean)(chunk, ...rest);
      };
      rl.question(query, (answer) => {
        muted = false;
        (stdout as unknown as { write: typeof process.stdout.write }).write = origWrite;
        stdout.write('\n');
        rl.close();
        resolve(answer);
      });
      muted = true;
    } else {
      rl.question(query, (answer) => {
        rl.close();
        resolve(answer);
      });
    }
  });
}

async function main() {
  const usernameArg = getArgValue('--username')?.trim();
  const passwordArg = getArgValue('--password') ?? process.env.ADMIN_RECOVERY_PASSWORD;
  const wajibGanti = hasFlag('--wajib-ganti');

  const username = usernameArg || (await askQuestion('Username akun Admin yang dipulihkan: ')).trim();
  if (!username) {
    throw new Error('Username tidak boleh kosong.');
  }

  const admin = await prisma.pengguna.findUnique({ where: { username } });
  if (!admin) {
    throw new Error(`Akun dengan username "${username}" tidak ditemukan.`);
  }
  if (admin.peran !== 'Admin') {
    throw new Error(
      `Akun "${username}" bukan berperan Admin (peran saat ini: ${admin.peran}). Gunakan manajemen pengguna untuk reset akun Operator.`,
    );
  }

  const passwordBaru = passwordArg ?? (await askQuestion('Kata sandi baru (min. 8 karakter): ', true));
  if (passwordBaru.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`);
  }

  const passwordHash = await bcrypt.hash(passwordBaru, BCRYPT_SALT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.pengguna.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        aktif: true,
        wajibGantiPassword: wajibGanti,
        gagalLoginCount: 0,
        terkunciSampai: null,
        lastActivityAt: null,
      },
    });

    await tx.logAktivitas.create({
      data: {
        penggunaId: admin.id,
        aksi: 'pulihkan_admin',
        objek: 'pengguna',
        objekId: admin.id,
        ringkasan: `Pemulihan akun Admin "${admin.username}" dijalankan melalui skrip server (wajib_ganti_password=${wajibGanti}).`,
      },
    });
  });

  console.log(
    `Akun Admin "${admin.username}" berhasil dipulihkan, diaktifkan, kunci dibuka, dan dicatat ke log_aktivitas.`,
  );
}

main()
  .catch((err) => {
    console.error('Pemulihan Admin gagal:', err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
