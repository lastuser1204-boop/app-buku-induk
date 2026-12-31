import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { postCetakSiswaPdf } from '../api/cetak.api';
import { extractApiErrorMessage, extractApiErrorMessageAsync } from '../api/client';
import { getSiswaDetail } from '../api/siswa.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/auth.context';
import { SiswaRaporSection } from '../features/rapor/SiswaRaporSection';
import { ArsipSiswaModal } from '../features/siswa/ArsipSiswaModal';
import {
  JENIS_PERISTIWA_LABEL,
  STATUS_SISWA_BADGE,
  formatJenisKelamin,
} from '../features/siswa/siswa.constants';
import { formatTanggalIndonesia, formatWaktuIndonesia } from '../utils/date';

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
}) {
  const display =
    value !== null && value !== undefined && String(value).trim() !== ''
      ? String(value)
      : '-';
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={`mt-1 text-sm text-slate-900 ${mono ? 'font-mono font-medium' : ''}`}>
        {display}
      </dd>
    </div>
  );
}

export function SiswaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.peran === 'Admin';

  const navNotice = (location.state as { notice?: string } | null)?.notice ?? null;
  const [notice, setNotice] = useState<string | null>(navNotice);
  const [cetakError, setCetakError] = useState<string | null>(null);
  const [sertakanFotoCetak, setSertakanFotoCetak] = useState(true);
  const [sertakanRaporCetak, setSertakanRaporCetak] = useState(true);
  const [lampirkanPdfRapor, setLampirkanPdfRapor] = useState(false);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [showArsipModal, setShowArsipModal] = useState(false);

  const {
    data: detail,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['siswa-detail', id],
    queryFn: () => getSiswaDetail(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Memuat detail data siswa...</p>;
  }

  if (isError || !detail) {
    return (
      <div className="space-y-4">
        <Alert variant="error">
          {extractApiErrorMessage(error, 'Data siswa tidak ditemukan.')}
        </Alert>
        <Link to="/siswa">
          <Button variant="secondary">Kembali ke Daftar Siswa</Button>
        </Link>
      </div>
    );
  }

  const statusBadge = STATUS_SISWA_BADGE[detail.status] ?? {
    label: detail.status,
    variant: 'neutral' as const,
  };

  const bolehCatatMutasi =
    !detail.diarsipkan &&
    (isAdmin || detail.status === 'Aktif' || detail.status === 'Terdaftar');

  const ortu = detail.orang_tua_wali;
  const fotoSrc = detail.foto_url
    ? `${detail.foto_url}?v=${encodeURIComponent(detail.updated_at)}`
    : null;

  const handleCetakPdf = async () => {
    setCetakError(null);
    setNotice(null);
    setPrintingPdf(true);
    try {
      const hasil = await postCetakSiswaPdf(
        detail.id,
        {
          sertakanFoto: sertakanFotoCetak,
          sertakanRapor: sertakanRaporCetak,
          lampirkanPdfRapor,
        },
        detail.nis,
      );
      const durasiInfo =
        hasil.durasiMs !== null ? ` (${(hasil.durasiMs / 1000).toFixed(2)} detik)` : '';
      const raporInfo =
        hasil.jumlahRaporTerlampir > 0
          ? ` + ${hasil.jumlahRaporTerlampir} PDF rapor digabungkan`
          : '';
      setNotice(`PDF Buku Induk berhasil diunduh: ${hasil.filename}${raporInfo}${durasiInfo}.`);
    } catch (err) {
      setCetakError(
        await extractApiErrorMessageAsync(err, 'Gagal mencetak PDF Buku Induk siswa.'),
      );
    } finally {
      setPrintingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Aksi */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{detail.nama_lengkap}</h1>
            <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
            {detail.diarsipkan && <Badge variant="danger">Diarsipkan</Badge>}
            {detail.kelengkapan.lengkap ? (
              <Badge variant="success">Data Lengkap</Badge>
            ) : (
              <Badge variant="warning">
                Belum Lengkap ({detail.kelengkapan.field_kurang.length})
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            NIS: <span className="font-mono font-semibold text-slate-900">{detail.nis}</span>
            {detail.nisn && (
              <>
                {' · '}NISN:{' '}
                <span className="font-mono font-semibold text-slate-900">{detail.nisn}</span>
              </>
            )}
            {detail.kelas_saat_ini?.nama_rombel && (
              <>
                {' · '}Kelas:{' '}
                <strong className="text-slate-900">
                  {detail.kelas_saat_ini.nama_rombel} (TP {detail.kelas_saat_ini.tahun_pelajaran_nama}
                  )
                </strong>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/siswa">
            <Button variant="secondary">Kembali</Button>
          </Link>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={sertakanFotoCetak}
              onChange={(e) => setSertakanFotoCetak(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900"
            />
            Foto
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={sertakanRaporCetak}
              onChange={(e) => setSertakanRaporCetak(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900"
            />
            Daftar Rapor
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={lampirkanPdfRapor}
              onChange={(e) => setLampirkanPdfRapor(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900"
            />
            Gabung PDF Rapor
          </label>
          <Button variant="secondary" disabled={printingPdf} onClick={handleCetakPdf}>
            {printingPdf ? 'Mencetak PDF...' : 'Cetak Buku Induk (PDF)'}
          </Button>
          {detail.dapat_diubah && (
            <>
              <Link to={`/siswa/${detail.id}/ubah`}>
                <Button variant="secondary">Ubah Data</Button>
              </Link>
              <Link to={`/siswa/${detail.id}/foto`}>
                <Button variant="secondary">
                  {detail.foto_url ? 'Ganti Foto' : 'Unggah Foto'}
                </Button>
              </Link>
            </>
          )}
          {bolehCatatMutasi && (
            <Link to={`/siswa/${detail.id}/mutasi`}>
              <Button>Catat Mutasi / Status</Button>
            </Link>
          )}
          {isAdmin && !detail.diarsipkan && (
            <Button variant="danger" onClick={() => setShowArsipModal(true)}>
              Arsipkan
            </Button>
          )}
        </div>
      </div>

      {cetakError && <Alert variant="error">{cetakError}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {detail.diarsipkan && (
        <Alert variant="warning">
          <strong>Data ini berstatus Arsip.</strong> Diarsipkan oleh{' '}
          <strong>{detail.diarsipkan_oleh?.nama ?? 'Admin'}</strong> pada{' '}
          {formatWaktuIndonesia(detail.diarsipkan_pada)}. Alasan:{' '}
          <em>{detail.alasan_arsip ?? '-'}</em>
        </Alert>
      )}

      {!detail.kelengkapan.lengkap && (
        <Alert variant="info">
          <strong>Kelengkapan data belum penuh.</strong> Field yang masih kosong:{' '}
          {detail.kelengkapan.field_kurang.join(', ')}.
        </Alert>
      )}

      {!detail.dapat_diubah && !isAdmin && (
        <Alert variant="info">
          Siswa ini berstatus <strong>{detail.status}</strong>
          {detail.diarsipkan ? ' (diarsipkan)' : ''}. Operator tetap dapat melihat seluruh data dan
          riwayatnya; perubahan data hanya dapat dilakukan oleh Admin.
        </Alert>
      )}

      {/* Ringkasan Identitas & Pasfoto */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Identitas Siswa</h2>
        <div className="mt-4 flex flex-col gap-6 md:flex-row">
          {/* Pasfoto 3x4 */}
          <div className="w-36 shrink-0">
            <div className="flex h-48 w-36 items-center justify-center overflow-hidden rounded-md border border-slate-300 bg-slate-100">
              {fotoSrc ? (
                <img
                  src={fotoSrc}
                  alt={`Pasfoto ${detail.nama_lengkap}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="px-3 text-center text-xs text-slate-500">
                  <p className="font-semibold">Pasfoto 3×4</p>
                  <p className="mt-1">Belum ada foto</p>
                </div>
              )}
            </div>
            {detail.dapat_diubah && (
              <Link
                to={`/siswa/${detail.id}/foto`}
                className="mt-2 block text-center text-xs font-semibold text-slate-700 underline hover:text-slate-900"
              >
                {detail.foto_url ? 'Ganti foto siswa' : 'Unggah foto siswa'}
              </Link>
            )}
          </div>

          <dl className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoRow label="NIS" value={detail.nis} mono />
            <InfoRow label="NISN" value={detail.nisn} mono />
            <InfoRow label="NIK" value={detail.nik} mono />
            <InfoRow label="Nama Lengkap" value={detail.nama_lengkap} />
            <InfoRow label="Nama Panggilan" value={detail.nama_panggilan} />
            <InfoRow label="Jenis Kelamin" value={formatJenisKelamin(detail.jenis_kelamin)} />
            <InfoRow
              label="Tempat, Tanggal Lahir"
              value={`${detail.tempat_lahir}, ${formatTanggalIndonesia(detail.tanggal_lahir)}`}
            />
            <InfoRow label="Agama" value={detail.agama} />
            <InfoRow label="Kewarganegaraan" value={detail.kewarganegaraan} />
            <InfoRow label="Nomor KK" value={detail.no_kk} mono />
            <InfoRow label="Nomor Akta Lahir" value={detail.no_akta_lahir} mono />
            <InfoRow label="Anak Ke-" value={detail.anak_ke} />
            <InfoRow label="Jumlah Saudara Kandung" value={detail.jumlah_saudara_kandung} />
            <InfoRow label="Kebutuhan Khusus" value={detail.kebutuhan_khusus} />
            <InfoRow label="Nomor HP Siswa" value={detail.hp_siswa} mono />
          </dl>
        </div>
      </section>

      {/* Alamat */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Alamat Tempat Tinggal</h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <InfoRow label="Alamat Jalan / Dusun" value={detail.alamat} />
          </div>
          <InfoRow label="RT / RW" value={detail.rt || detail.rw ? `${detail.rt ?? '-'} / ${detail.rw ?? '-'}` : '-'} />
          <InfoRow label="Desa / Kelurahan" value={detail.desa_kelurahan} />
          <InfoRow label="Kecamatan" value={detail.kecamatan} />
          <InfoRow label="Kabupaten / Kota" value={detail.kabupaten_kota} />
          <InfoRow label="Provinsi" value={detail.provinsi} />
          <InfoRow label="Kode Pos" value={detail.kode_pos} mono />
        </dl>
      </section>

      {/* Orang Tua dan Wali */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Data Orang Tua dan Wali</h2>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 rounded-md border border-slate-200 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Ayah</h3>
            <dl className="space-y-2.5">
              <InfoRow label="Nama Ayah" value={ortu.ayah_nama} />
              <InfoRow label="NIK Ayah" value={ortu.ayah_nik} mono />
              <InfoRow label="Pendidikan" value={ortu.ayah_pendidikan} />
              <InfoRow label="Pekerjaan" value={ortu.ayah_pekerjaan} />
              <InfoRow label="Penghasilan" value={ortu.ayah_penghasilan} />
            </dl>
          </div>

          <div className="space-y-3 rounded-md border border-slate-200 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Ibu</h3>
            <dl className="space-y-2.5">
              <InfoRow label="Nama Ibu" value={ortu.ibu_nama} />
              <InfoRow label="NIK Ibu" value={ortu.ibu_nik} mono />
              <InfoRow label="Pendidikan" value={ortu.ibu_pendidikan} />
              <InfoRow label="Pekerjaan" value={ortu.ibu_pekerjaan} />
              <InfoRow label="Penghasilan" value={ortu.ibu_penghasilan} />
            </dl>
          </div>

          <div className="space-y-3 rounded-md border border-slate-200 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Wali</h3>
            <dl className="space-y-2.5">
              <InfoRow label="Nama Wali" value={ortu.wali_nama} />
              <InfoRow label="NIK Wali" value={ortu.wali_nik} mono />
              <InfoRow label="Pendidikan" value={ortu.wali_pendidikan} />
              <InfoRow label="Pekerjaan" value={ortu.wali_pekerjaan} />
              <InfoRow label="Penghasilan" value={ortu.wali_penghasilan} />
            </dl>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
          <InfoRow label="HP Utama Orang Tua / Wali" value={ortu.hp_orang_tua} mono />
          <InfoRow label="Alamat Orang Tua / Wali" value={ortu.alamat_orang_tua} />
        </dl>
      </section>

      {/* Data Masuk */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Data Penerimaan / Masuk</h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <InfoRow
            label="Tanggal Diterima"
            value={formatTanggalIndonesia(detail.tanggal_diterima)}
          />
          <InfoRow label="Kelas Saat Diterima" value={detail.kelas_saat_diterima} />
          <InfoRow label="Sekolah Asal" value={detail.sekolah_asal} />
          <InfoRow label="No. Ijazah / Surat Pindah" value={detail.no_dokumen_asal} mono />
        </dl>
      </section>

      {/* Riwayat Kelas */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Riwayat Kelas per Tahun Pelajaran</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Tahun Pelajaran</th>
                <th className="px-4 py-2.5">Kelas / Rombel</th>
                <th className="px-4 py-2.5">Tingkat</th>
                <th className="px-4 py-2.5">Status Keanggotaan</th>
                <th className="px-4 py-2.5">Dicatat Pada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {detail.riwayat_kelas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-4 text-center text-slate-500">
                    Belum ada catatan penempatan kelas.
                  </td>
                </tr>
              ) : (
                detail.riwayat_kelas.map((rk) => (
                  <tr key={rk.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">
                      {rk.tahun_pelajaran_nama}{' '}
                      <span className="text-xs text-slate-500">({rk.tahun_pelajaran_status})</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-800">
                      {rk.nama_rombel ?? <span className="text-slate-500">Belum ditempatkan</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                      {rk.tingkat ?? '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 capitalize text-slate-700">
                      {rk.status_keanggotaan}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                      {formatWaktuIndonesia(rk.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Riwayat Peristiwa / Mutasi (Kronologis) */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Riwayat Peristiwa dan Mutasi (Kronologis)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Setiap peristiwa masuk, mutasi, keluar, lulus, naik, atau tinggal kelas tersimpan
              secara kronologis dan tidak dihapus.
            </p>
          </div>
          {bolehCatatMutasi && (
            <Link to={`/siswa/${detail.id}/mutasi`}>
              <Button variant="secondary">+ Catat Mutasi / Status</Button>
            </Link>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Tanggal</th>
                <th className="px-4 py-2.5">Jenis Peristiwa</th>
                <th className="px-4 py-2.5">Sekolah Terkait / Kelas</th>
                <th className="px-4 py-2.5">No. Surat / Ijazah</th>
                <th className="px-4 py-2.5">Keterangan / Alasan</th>
                <th className="px-4 py-2.5">Dicatat Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {detail.riwayat_peristiwa.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-4 text-center text-slate-500">
                    Belum ada riwayat peristiwa tercatat.
                  </td>
                </tr>
              ) : (
                detail.riwayat_peristiwa.map((p) => {
                  const metaJenis = JENIS_PERISTIWA_LABEL[p.jenis] ?? {
                    label: p.jenis,
                    variant: 'neutral' as const,
                  };
                  const detailLokasi: string[] = [];
                  if (p.sekolah_terkait) detailLokasi.push(p.sekolah_terkait);
                  if (p.kelas_asal) {
                    detailLokasi.push(
                      `Dari ${p.kelas_asal.nama_rombel}${p.tahun_asal ? ` (${p.tahun_asal.nama})` : ''}`,
                    );
                  }
                  if (p.kelas_tujuan) {
                    detailLokasi.push(
                      `Ke ${p.kelas_tujuan.nama_rombel}${p.tahun_tujuan ? ` (${p.tahun_tujuan.nama})` : ''}`,
                    );
                  }
                  return (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">
                        {formatTanggalIndonesia(p.tanggal)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge variant={metaJenis.variant}>{metaJenis.label}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {detailLokasi.length > 0 ? detailLokasi.join(' · ') : '-'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-700">
                        {p.nomor_surat ?? '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{p.keterangan ?? '-'}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                        {p.created_by.nama}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Arsip Rapor Semester (PDF) */}
      <SiswaRaporSection
        siswaId={detail.id}
        namaSiswa={detail.nama_lengkap}
        nis={detail.nis}
        isAdmin={isAdmin}
      />

      {/* Metadata Pencatatan */}
      <section className="rounded-lg border border-slate-200 bg-slate-50 px-6 py-4 text-xs text-slate-600">
        <div className="flex flex-wrap justify-between gap-2">
          <span>
            Dibuat oleh <strong>{detail.created_by.nama}</strong> pada{' '}
            {formatWaktuIndonesia(detail.created_at)}
          </span>
          <span>
            Terakhir diperbarui oleh <strong>{detail.updated_by.nama}</strong> pada{' '}
            {formatWaktuIndonesia(detail.updated_at)}
          </span>
        </div>
      </section>

      {isAdmin && showArsipModal && (
        <ArsipSiswaModal
          siswa={{ id: detail.id, nis: detail.nis, nama_lengkap: detail.nama_lengkap }}
          onClose={() => setShowArsipModal(false)}
          onSuccess={() => setNotice(`Data siswa "${detail.nama_lengkap}" berhasil diarsipkan.`)}
        />
      )}
    </div>
  );
}
