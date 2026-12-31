import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { extractApiErrorMessage, extractApiErrorMessageAsync } from '../../api/client';
import {
  deleteRaporPdf,
  downloadRaporPdf,
  formatUkuranFile,
  getRaporBySiswa,
  getRaporUploadMode,
  openRaporPdfInTab,
  uploadRaporPdf,
  type RaporDokumenItem,
  type SemesterRapor,
} from '../../api/rapor.api';
import { getTahunPelajaranList } from '../../api/tahun-pelajaran.api';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { formatTanggalIndonesia, formatWaktuIndonesia } from '../../utils/date';

interface SiswaRaporSectionProps {
  siswaId: string;
  namaSiswa: string;
  nis: string;
  isAdmin: boolean;
}

export function SiswaRaporSection({
  siswaId,
  namaSiswa,
  nis,
  isAdmin,
}: SiswaRaporSectionProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [tahunId, setTahunId] = useState('');
  const [semester, setSemester] = useState<SemesterRapor>('Ganjil');
  const [tanggalRapor, setTanggalRapor] = useState('');
  const [catatan, setCatatan] = useState('');
  const [timpa, setTimpa] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: raporData, isLoading, isError, error } = useQuery({
    queryKey: ['rapor-siswa', siswaId],
    queryFn: () => getRaporBySiswa(siswaId),
    enabled: Boolean(siswaId),
  });

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const { data: uploadMode } = useQuery({
    queryKey: ['rapor-upload-mode'],
    queryFn: getRaporUploadMode,
    staleTime: 5 * 60_000,
  });

  const tahunBerjalan = useMemo(
    () => tahunData?.items.find((t) => t.status === 'Berjalan') ?? tahunData?.items[0] ?? null,
    [tahunData],
  );

  useEffect(() => {
    if (!tahunId && tahunBerjalan) {
      setTahunId(tahunBerjalan.id);
    }
  }, [tahunId, tahunBerjalan]);

  const items = raporData?.items ?? [];
  const bolehUnggah = Boolean(raporData?.dapat_unggah);
  const maxLimitLabel =
    uploadMode?.mode === 'signed'
      ? '10 MB'
      : '4 MB (mode server langsung)';

  const existingMatch = useMemo(
    () =>
      items.find(
        (r) => r.tahun_pelajaran_id === tahunId && r.semester === semester,
      ) ?? null,
    [items, tahunId, semester],
  );

  const resetForm = () => {
    setSelectedFile(null);
    setTanggalRapor('');
    setCatatan('');
    setTimpa(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleOpenReplace = (row: RaporDokumenItem) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setTahunId(row.tahun_pelajaran_id);
    setSemester(row.semester);
    setTanggalRapor(row.tanggal_rapor ?? '');
    setCatatan(row.catatan ?? '');
    setTimpa(true);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!tahunId) {
      setErrorMsg('Pilih tahun pelajaran terlebih dahulu.');
      return;
    }
    if (!selectedFile) {
      setErrorMsg('Pilih berkas PDF rapor terlebih dahulu.');
      return;
    }
    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Berkas rapor harus berformat .pdf.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await uploadRaporPdf({
        siswaId,
        tahunPelajaranId: tahunId,
        semester,
        file: selectedFile,
        tanggalRapor: tanggalRapor || undefined,
        catatan: catatan || undefined,
        timpa: existingMatch ? true : timpa,
      });

      setSuccessMsg(
        `Arsip PDF rapor TP ${result.item.tahun_pelajaran.nama} Semester ${result.item.semester} berhasil ${
          result.diganti ? 'diganti' : 'diunggah'
        } (${result.item.nama_file_asli}).`,
      );
      resetForm();
      setShowForm(false);
      await queryClient.invalidateQueries({ queryKey: ['rapor-siswa', siswaId] });
      await queryClient.invalidateQueries({ queryKey: ['rapor-list'] });
      await queryClient.invalidateQueries({ queryKey: ['ekspor-ringkasan'] });
      await queryClient.invalidateQueries({ queryKey: ['cetak-batch-pratinjau'] });
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal mengunggah berkas PDF rapor.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (row: RaporDokumenItem) => {
    setErrorMsg(null);
    setDownloadingId(row.id);
    try {
      await downloadRaporPdf(row);
    } catch (err) {
      setErrorMsg(await extractApiErrorMessageAsync(err, 'Gagal mengunduh PDF rapor.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (row: RaporDokumenItem) => {
    const ok = window.confirm(
      `Hapus arsip PDF rapor ${namaSiswa} (NIS ${nis}) TP ${row.tahun_pelajaran.nama} Semester ${row.semester}?\n\nBerkas "${row.nama_file_asli}" akan dihapus permanen.`,
    );
    if (!ok) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(row.id);
    try {
      await deleteRaporPdf(row.id);
      setSuccessMsg(
        `Arsip PDF rapor TP ${row.tahun_pelajaran.nama} Semester ${row.semester} berhasil dihapus.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['rapor-siswa', siswaId] });
      await queryClient.invalidateQueries({ queryKey: ['rapor-list'] });
      await queryClient.invalidateQueries({ queryKey: ['ekspor-ringkasan'] });
      await queryClient.invalidateQueries({ queryKey: ['cetak-batch-pratinjau'] });
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal menghapus arsip PDF rapor.'));
    } finally {
      setDeletingId(null);
    }
  };

  const inputClass =
    'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200';

  return (
    <section
      id="arsip-rapor"
      className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Arsip Rapor Semester (PDF)</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Simpan berkas PDF rapor resmi (mis. e-Rapor atau hasil scan) per tahun pelajaran &amp;
            semester. Maksimal {maxLimitLabel} per berkas.
          </p>
        </div>

        {bolehUnggah && (
          <Button
            variant={showForm ? 'secondary' : 'primary'}
            onClick={() => {
              setErrorMsg(null);
              setSuccessMsg(null);
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                setShowForm(true);
              }
            }}
          >
            {showForm ? 'Tutup Form' : '+ Unggah PDF Rapor'}
          </Button>
        )}
      </div>

      {errorMsg && (
        <div className="mt-4">
          <Alert variant="error">{errorMsg}</Alert>
        </div>
      )}
      {successMsg && (
        <div className="mt-4">
          <Alert variant="success">{successMsg}</Alert>
        </div>
      )}

      {showForm && bolehUnggah && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-4 rounded-md border border-slate-200 bg-slate-50 p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="rapor-tahun" className="block text-xs font-medium text-slate-700">
                Tahun Pelajaran <span className="text-red-600">*</span>
              </label>
              <select
                id="rapor-tahun"
                className={inputClass}
                value={tahunId}
                onChange={(e) => setTahunId(e.target.value)}
                required
              >
                <option value="">-- Pilih Tahun --</option>
                {(tahunData?.items ?? []).map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.nama} ({tp.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="rapor-semester" className="block text-xs font-medium text-slate-700">
                Semester <span className="text-red-600">*</span>
              </label>
              <select
                id="rapor-semester"
                className={inputClass}
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterRapor)}
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="rapor-tanggal" className="block text-xs font-medium text-slate-700">
                Tanggal Rapor (Opsional)
              </label>
              <input
                id="rapor-tanggal"
                type="date"
                className={inputClass}
                value={tanggalRapor}
                onChange={(e) => setTanggalRapor(e.target.value)}
              />
            </div>
          </div>

          {existingMatch && (
            <Alert variant="warning">
              Rapor untuk TP <strong>{existingMatch.tahun_pelajaran.nama}</strong> Semester{' '}
              <strong>{semester}</strong> sudah tersedia ({existingMatch.nama_file_asli}). Menyimpan
              berkas baru akan <strong>mengganti</strong> berkas lama.
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="rapor-file" className="block text-xs font-medium text-slate-700">
                Berkas PDF Rapor <span className="text-red-600">*</span>
              </label>
              <input
                ref={fileInputRef}
                id="rapor-file"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 file:mr-3 file:rounded file:border-0 file:bg-slate-900 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
              />
              {selectedFile && (
                <p className="text-xs text-slate-600">
                  Dipilih: <strong>{selectedFile.name}</strong> ({formatUkuranFile(selectedFile.size)})
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="rapor-catatan" className="block text-xs font-medium text-slate-700">
                Catatan (Opsional)
              </label>
              <input
                id="rapor-catatan"
                type="text"
                maxLength={500}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Mis. Rapor asli e-Rapor / revisi nilai"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting || !selectedFile || !tahunId}>
              {submitting
                ? 'Mengunggah...'
                : existingMatch
                  ? 'Ganti File Rapor'
                  : 'Simpan PDF Rapor'}
            </Button>
          </div>
        </form>
      )}

      {isError && (
        <div className="mt-4">
          <Alert variant="error">
            {extractApiErrorMessage(error, 'Gagal memuat daftar arsip rapor siswa.')}
          </Alert>
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Tahun Pelajaran</th>
              <th className="px-4 py-2.5">Semester</th>
              <th className="px-4 py-2.5">Kelas</th>
              <th className="px-4 py-2.5">Berkas PDF</th>
              <th className="px-4 py-2.5">Tanggal Rapor</th>
              <th className="px-4 py-2.5">Diunggah</th>
              <th className="px-4 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-5 text-center text-slate-500">
                  Memuat arsip rapor...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-5 text-center text-slate-500">
                  Belum ada file PDF rapor yang diunggah untuk siswa ini.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">
                    {row.tahun_pelajaran.nama}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <Badge variant={row.semester === 'Ganjil' ? 'info' : 'success'}>
                      {row.semester}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                    {row.kelas?.nama_rombel ?? '-'}
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-slate-900">{row.nama_file_asli}</p>
                    <p className="text-xs text-slate-500">
                      {formatUkuranFile(row.ukuran_byte)}
                      {row.catatan ? ` · ${row.catatan}` : ''}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                    {row.tanggal_rapor ? formatTanggalIndonesia(row.tanggal_rapor) : '-'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                    <p>{row.diperbarui_oleh.nama}</p>
                    <p>{formatWaktuIndonesia(row.updated_at)}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="secondary" onClick={() => openRaporPdfInTab(row.id)}>
                        Lihat
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={downloadingId === row.id}
                        onClick={() => handleDownload(row)}
                      >
                        {downloadingId === row.id ? '...' : 'Unduh'}
                      </Button>
                      {row.dapat_diganti && (
                        <Button variant="secondary" onClick={() => handleOpenReplace(row)}>
                          Ganti
                        </Button>
                      )}
                      {isAdmin && row.dapat_dihapus && (
                        <Button
                          variant="danger"
                          disabled={deletingId === row.id}
                          onClick={() => handleDelete(row)}
                        >
                          {deletingId === row.id ? '...' : 'Hapus'}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
