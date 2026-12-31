import {
  apiClient,
  downloadBlobFile,
  parseContentDispositionFilename,
} from './client';

export type FormatEkspor = 'xlsx' | 'csv';

export interface EksporRingkasanResponse {
  total_siswa: number;
  siswa_aktif: number;
  siswa_arsip: number;
  total_tahun_pelajaran: number;
  total_kelas: number;
  total_keanggotaan_kelas: number;
  total_peristiwa: number;
  total_rapor: number;
  ekspor_terakhir: {
    id: string;
    waktu: string;
    ringkasan: string;
    pengguna: { id: string; nama: string; username: string } | null;
  } | null;
}

export async function getEksporRingkasan(): Promise<EksporRingkasanResponse> {
  const { data } = await apiClient.get<EksporRingkasanResponse>('/ekspor/ringkasan');
  return data;
}

export async function postEksporCadangan(format: FormatEkspor): Promise<{
  filename: string;
  jumlahSiswa: number;
}> {
  const response = await apiClient.post<Blob>(
    '/ekspor',
    { format },
    { responseType: 'blob' },
  );

  const disposition = response.headers['content-disposition'] as string | undefined;
  const filename = parseContentDispositionFilename(
    disposition,
    `cadangan-buku-induk.${format}`,
  );
  const jumlahHeader = Number(response.headers['x-ekspor-jumlah-siswa'] ?? '0');

  downloadBlobFile(response.data, filename);

  return {
    filename,
    jumlahSiswa: Number.isFinite(jumlahHeader) ? jumlahHeader : 0,
  };
}
