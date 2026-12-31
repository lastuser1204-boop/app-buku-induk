import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { extractApiErrorMessage } from '../../api/client';
import {
  formatUkuranFile,
  uploadRaporPdf,
  type SemesterRapor,
} from '../../api/rapor.api';
import { getSiswaList, type SiswaListItem } from '../../api/siswa.api';
import { getTahunPelajaranList } from '../../api/tahun-pelajaran.api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';

interface RaporUploadModalProps {
  onClose: () => void;
  onSuccess: (message: string) => void;
  defaultTahunId?: string;
  defaultSemester?: SemesterRapor;
}

export function RaporUploadModal({
  onClose,
  onSuccess,
  defaultTahunId = '',
  defaultSemester = 'Ganjil',
}: RaporUploadModalProps) {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSiswa, setSelectedSiswa] = useState<SiswaListItem | null>(null);
  const [tahunId, setTahunId] = useState(defaultTahunId);
  const [semester, setSemester] = useState<SemesterRapor>(defaultSemester);
  const [tanggalRapor, setTanggalRapor] = useState('');
  const [catatan, setCatatan] = useState('');
  const [timpa, setTimpa] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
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

  const { data: siswaResult, isFetching: loadingSiswa } = useQuery({
    queryKey: ['rapor-modal-cari-siswa', searchQuery],
    queryFn: () =>
      getSiswaList({
        q: searchQuery || undefined,
        status: 'semua',
        tahun_pelajaran_id: 'semua',
        arsip: 'semua',
        page: 1,
        page_size: 25,
      }),
    enabled: !selectedSiswa,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedSiswa) {
      setErrorMsg('Pilih siswa terlebih dahulu.');
      return;
    }
    if (!tahunId) {
      setErrorMsg('Pilih tahun pelajaran terlebih dahulu.');
      return;
    }
    if (!file) {
      setErrorMsg('Pilih berkas PDF rapor terlebih dahulu.');
      return;
    }
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Berkas rapor harus berekstensi .pdf.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await uploadRaporPdf({
        siswaId: selectedSiswa.id,
        tahunPelajaranId: tahunId,
        semester,
        file,
        tanggalRapor: tanggalRapor || undefined,
        catatan: catatan || undefined,
        timpa,
      });

      await queryClient.invalidateQueries({ queryKey: ['rapor-list'] });
      await queryClient.invalidateQueries({ queryKey: ['rapor-siswa', selectedSiswa.id] });
      await queryClient.invalidateQueries({ queryKey: ['ekspor-ringkasan'] });

      onSuccess(
        `Rapor PDF untuk ${selectedSiswa.nama_lengkap} (NIS ${selectedSiswa.nis}) TP ${res.item.tahun_pelajaran.nama} Semester ${semester} berhasil ${
          res.diganti ? 'diganti' : 'diunggah'
        }.`,
      );
      onClose();
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal mengunggah berkas PDF rapor.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-upload-rapor-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="modal-upload-rapor-title" className="text-lg font-bold text-slate-900">
              Unggah PDF Rapor Satuan
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Pilih siswa, tahun pelajaran, semester, lalu unggah file PDF rapor.
            </p>
          </div>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Tutup
          </Button>
        </div>

        {errorMsg && (
          <div className="mt-4">
            <Alert variant="error">{errorMsg}</Alert>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Pemilihan Siswa */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Siswa <span className="text-red-600">*</span>
            </label>
            {selectedSiswa ? (
              <div className="flex items-center justify-between gap-3 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{selectedSiswa.nama_lengkap}</p>
                  <p className="text-xs text-slate-600">
                    NIS <span className="font-mono">{selectedSiswa.nis}</span>
                    {selectedSiswa.nisn ? ` · NISN ${selectedSiswa.nisn}` : ''}
                    {selectedSiswa.kelas?.nama_rombel
                      ? ` · Kelas ${selectedSiswa.kelas.nama_rombel}`
                      : ''}
                    {` · ${selectedSiswa.status}`}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setSelectedSiswa(null)}>
                  Ganti
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setSearchQuery(searchInput.trim());
                      }
                    }}
                    placeholder="Cari nama, NIS, NISN, atau NIK..."
                    className={inputClass}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setSearchQuery(searchInput.trim())}
                  >
                    Cari
                  </Button>
                </div>
                <div className="max-h-44 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100">
                  {loadingSiswa ? (
                    <p className="px-3 py-3 text-center text-xs text-slate-500">Mencari siswa...</p>
                  ) : (siswaResult?.items ?? []).length === 0 ? (
                    <p className="px-3 py-3 text-center text-xs text-slate-500">
                      Tidak ada siswa ditemukan.
                    </p>
                  ) : (
                    (siswaResult?.items ?? []).slice(0, 12).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSiswa(s)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-100"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{s.nama_lengkap}</span>
                          <span className="ml-2 font-mono text-slate-600">NIS {s.nis}</span>
                          {s.kelas?.nama_rombel && (
                            <span className="ml-2 text-slate-500">({s.kelas.nama_rombel})</span>
                          )}
                        </div>
                        <span className="text-slate-500">{s.status}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="modal-tahun" className="block text-xs font-medium text-slate-700">
                Tahun Pelajaran <span className="text-red-600">*</span>
              </label>
              <select
                id="modal-tahun"
                className={inputClass}
                value={tahunId}
                onChange={(e) => setTahunId(e.target.value)}
                required
              >
                <option value="">-- Pilih --</option>
                {(tahunData?.items ?? []).map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.nama} ({tp.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="modal-semester" className="block text-xs font-medium text-slate-700">
                Semester <span className="text-red-600">*</span>
              </label>
              <select
                id="modal-semester"
                className={inputClass}
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterRapor)}
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="modal-tgl" className="block text-xs font-medium text-slate-700">
                Tanggal Rapor
              </label>
              <input
                id="modal-tgl"
                type="date"
                className={inputClass}
                value={tanggalRapor}
                onChange={(e) => setTanggalRapor(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="modal-file" className="block text-xs font-medium text-slate-700">
              Berkas PDF Rapor <span className="text-red-600">*</span>
            </label>
            <input
              id="modal-file"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 file:mr-3 file:rounded file:border-0 file:bg-slate-900 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
            />
            {file && (
              <p className="text-xs text-slate-600">
                Dipilih: <strong>{file.name}</strong> ({formatUkuranFile(file.size)})
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="modal-catatan" className="block text-xs font-medium text-slate-700">
              Catatan (Opsional)
            </label>
            <input
              id="modal-catatan"
              type="text"
              maxLength={500}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Mis. Rapor asli e-Rapor"
              className={inputClass}
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={timpa}
              onChange={(e) => setTimpa(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900"
            />
            Ganti file lama jika rapor pada semester ini sudah ada
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting || !selectedSiswa || !file || !tahunId}>
              {submitting ? 'Mengunggah...' : 'Simpan PDF Rapor'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
