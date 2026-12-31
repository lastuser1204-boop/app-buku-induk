import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import {
  getNaikKelasDetail,
  getNaikKelasList,
  patchNaikKelasItem,
  postBatalNaikKelas,
  postKonfirmasiNaikKelas,
  postNaikKelasPratinjau,
  postPetakanRombel,
  type KeputusanNaikKelas,
  type ProsesNaikKelasDetailResponse,
} from '../api/naik-kelas.api';
import { getTahunPelajaranList } from '../api/tahun-pelajaran.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { formatWaktuIndonesia } from '../utils/date';

const KEPUTUSAN_LABEL: Record<KeputusanNaikKelas, string> = {
  naik: 'Naik',
  tinggal: 'Tinggal',
  lulus: 'Lulus',
  dikecualikan: 'Dikecualikan',
};

export function NaikKelasPage() {
  const queryClient = useQueryClient();

  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const { data: listData } = useQuery({
    queryKey: ['naik-kelas-list'],
    queryFn: getNaikKelasList,
  });

  const tahunBisaDipakai = useMemo(
    () => (tahunData?.items ?? []).filter((t) => t.status !== 'Ditutup'),
    [tahunData],
  );

  const [tahunAsalId, setTahunAsalId] = useState('');
  const [tahunTujuanId, setTahunTujuanId] = useState('');
  const [tingkatAkhirManual, setTingkatAkhirManual] = useState<string>('');
  const [proses, setProses] = useState<ProsesNaikKelasDetailResponse | null>(null);
  const [bulkMapping, setBulkMapping] = useState<Record<string, string>>({});
  const [filterKelasAsal, setFilterKelasAsal] = useState('');
  const [filterKeputusan, setFilterKeputusan] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!tahunAsalId && tahunBisaDipakai.length > 0) {
      const berjalan = tahunBisaDipakai.find((t) => t.status === 'Berjalan');
      const asal = berjalan?.id ?? tahunBisaDipakai[0].id;
      setTahunAsalId(asal);
      const tujuan = tahunBisaDipakai.find((t) => t.id !== asal);
      if (tujuan && !tahunTujuanId) {
        setTahunTujuanId(tujuan.id);
      }
    }
  }, [tahunBisaDipakai, tahunAsalId, tahunTujuanId]);

  const butuhTingkatAkhirManual = listData && !listData.tingkat_akhir_default;

  const buatPratinjauMutation = useMutation({
    mutationFn: () =>
      postNaikKelasPratinjau({
        tahun_asal_id: tahunAsalId,
        tahun_tujuan_id: tahunTujuanId,
        tingkat_akhir: tingkatAkhirManual ? Number(tingkatAkhirManual) : undefined,
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setProses(res);
      setFilterKelasAsal('');
      setFilterKeputusan('');
      setSuccessMsg(
        `Pratinjau naik kelas ${res.tahun_asal.nama} → ${res.tahun_tujuan.nama} dibuat. Data siswa belum berubah sampai Anda menekan Konfirmasi.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['naik-kelas-list'] });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg(extractApiErrorMessage(err, 'Gagal membuat pratinjau naik kelas.'));
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({
      itemId,
      keputusan,
      kelasTujuanId,
    }: {
      itemId: string;
      keputusan?: KeputusanNaikKelas;
      kelasTujuanId?: string | null;
    }) => {
      if (!proses) throw new Error('Belum ada proses aktif.');
      return patchNaikKelasItem(proses.id, itemId, {
        keputusan,
        kelas_tujuan_id: kelasTujuanId,
      });
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setProses(res);
    },
    onError: (err) => {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal memperbarui keputusan siswa.'));
    },
  });

  const bulkMapMutation = useMutation({
    mutationFn: ({
      kelasAsalId,
      kelasTujuanId,
      keputusanFilter,
    }: {
      kelasAsalId: string;
      kelasTujuanId: string;
      keputusanFilter: 'naik' | 'tinggal';
    }) => {
      if (!proses) throw new Error('Belum ada proses aktif.');
      return postPetakanRombel(proses.id, {
        kelas_asal_id: kelasAsalId,
        kelas_tujuan_id: kelasTujuanId,
        keputusan_filter: keputusanFilter,
      });
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setProses(res);
      setSuccessMsg('Pemetaan rombel tujuan berhasil diterapkan.');
    },
    onError: (err) => {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal memetakan rombel massal.'));
    },
  });

  const konfirmasiMutation = useMutation({
    mutationFn: () => {
      if (!proses) throw new Error('Belum ada proses aktif.');
      return postKonfirmasiNaikKelas(proses.id);
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setProses(res);
      const hk = res.hasil_konfirmasi;
      setSuccessMsg(
        hk
          ? `Naik kelas berhasil dikonfirmasi: ${hk.naik} naik, ${hk.tinggal} tinggal, ${hk.lulus} lulus, ${hk.dikecualikan} dikecualikan. Riwayat kelas lama tetap utuh.`
          : 'Naik kelas berhasil dikonfirmasi.',
      );
      void queryClient.invalidateQueries({ queryKey: ['naik-kelas-list'] });
      void queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['kelas-list'] });
    },
    onError: (err) => {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal mengonfirmasi naik kelas.'));
    },
  });

  const batalMutation = useMutation({
    mutationFn: () => {
      if (!proses) throw new Error('Belum ada proses aktif.');
      return postBatalNaikKelas(proses.id);
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setProses(res);
      setSuccessMsg(
        `Proses naik kelas ${res.tahun_asal.nama} → ${res.tahun_tujuan.nama} telah dibatalkan.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['naik-kelas-list'] });
      void queryClient.invalidateQueries({ queryKey: ['siswa-list'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['kelas-list'] });
    },
    onError: (err) => {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal membatalkan proses naik kelas.'));
    },
  });

  const bukaProses = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const det = await getNaikKelasDetail(id);
      setProses(det);
      setFilterKelasAsal('');
      setFilterKeputusan('');
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Gagal memuat detail proses naik kelas.'));
    }
  };

  const filteredItems = useMemo(() => {
    if (!proses) return [];
    return proses.items.filter((item) => {
      if (filterKelasAsal && item.kelas_asal.id !== filterKelasAsal) return false;
      if (filterKeputusan && item.keputusan !== filterKeputusan) return false;
      return true;
    });
  }, [proses, filterKelasAsal, filterKeputusan]);

  const handleKonfirmasi = () => {
    if (!proses) return;
    const ok = window.confirm(
      `Konfirmasi proses naik kelas dari ${proses.tahun_asal.nama} ke ${proses.tahun_tujuan.nama}?\n\n` +
        `Naik: ${proses.ringkasan.naik}\n` +
        `Tinggal: ${proses.ringkasan.tinggal}\n` +
        `Lulus: ${proses.ringkasan.lulus}\n` +
        `Dikecualikan: ${proses.ringkasan.dikecualikan}\n\n` +
        `Riwayat kelas lama tidak akan diubah.`,
    );
    if (ok) konfirmasiMutation.mutate();
  };

  const handleBatal = () => {
    if (!proses) return;
    const pesan =
      proses.status === 'dikonfirmasi'
        ? `Batalkan HASIL KONFIRMASI naik kelas ${proses.tahun_asal.nama} → ${proses.tahun_tujuan.nama}?\n\nKeanggotaan tahun tujuan dan status Lulus dari proses ini akan dikembalikan agar pasangan tahun dapat diproses ulang.`
        : `Batalkan pratinjau naik kelas ${proses.tahun_asal.nama} → ${proses.tahun_tujuan.nama}?`;
    if (window.confirm(pesan)) batalMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Naik Kelas Massal (Admin)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Buat pratinjau kenaikan kelas dari tahun asal ke tahun tujuan tanpa mengubah data siswa.
          Riwayat kelas lama tetap terjaga setelah konfirmasi.
        </p>
      </div>

      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}
      {successMsg && <Alert variant="success">{successMsg}</Alert>}

      {butuhTingkatAkhirManual && (
        <Alert variant="warning">
          Jenjang sekolah belum diisi di{' '}
          <Link to="/profil-sekolah" className="font-semibold underline">
            Profil Sekolah
          </Link>
          . Isi jenjang (SD/SMP/SMA/SMK) di sana, atau tentukan <strong>Tingkat Akhir</strong>{' '}
          secara eksplisit di bawah ini.
        </Alert>
      )}

      {/* Form Buat Pratinjau */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Buat Pratinjau Baru</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="tp-asal" className="block text-xs font-medium text-slate-700">
              Tahun Pelajaran Asal
            </label>
            <select
              id="tp-asal"
              value={tahunAsalId}
              onChange={(e) => setTahunAsalId(e.target.value)}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {tahunBisaDipakai.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.nama} ({tp.status})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="tp-tujuan" className="block text-xs font-medium text-slate-700">
              Tahun Pelajaran Tujuan
            </label>
            <select
              id="tp-tujuan"
              value={tahunTujuanId}
              onChange={(e) => setTahunTujuanId(e.target.value)}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {tahunBisaDipakai.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.nama} ({tp.status})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="tingkat-akhir" className="block text-xs font-medium text-slate-700">
              Tingkat Akhir{' '}
              {listData?.tingkat_akhir_default
                ? `(otomatis ${listData.jenjang_sekolah}: ${listData.tingkat_akhir_default})`
                : '(wajib isi)'}
            </label>
            <input
              id="tingkat-akhir"
              type="number"
              min={1}
              max={13}
              value={tingkatAkhirManual}
              onChange={(e) => setTingkatAkhirManual(e.target.value)}
              placeholder={
                listData?.tingkat_akhir_default
                  ? String(listData.tingkat_akhir_default)
                  : 'Contoh: 6, 9, atau 12'
              }
              className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex items-end">
            <Button
              onClick={() => buatPratinjauMutation.mutate()}
              disabled={
                !tahunAsalId ||
                !tahunTujuanId ||
                tahunAsalId === tahunTujuanId ||
                buatPratinjauMutation.isPending
              }
            >
              {buatPratinjauMutation.isPending ? 'Membuat...' : 'Buat Pratinjau'}
            </Button>
          </div>
        </div>
      </section>

      {/* Detail Proses Aktif */}
      {proses && (
        <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  {proses.tahun_asal.nama} → {proses.tahun_tujuan.nama}
                </h2>
                <Badge
                  variant={
                    proses.status === 'dikonfirmasi'
                      ? 'success'
                      : proses.status === 'dibatalkan'
                        ? 'danger'
                        : 'info'
                  }
                >
                  {proses.status.toUpperCase()}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Jenjang: {proses.jenjang_sekolah ?? '-'} · Tingkat akhir:{' '}
                <strong>{proses.tingkat_akhir ?? '-'}</strong>
                {proses.dikonfirmasi_pada
                  ? ` · Dikonfirmasi ${formatWaktuIndonesia(proses.dikonfirmasi_pada)}`
                  : ''}
                {proses.dibatalkan_pada
                  ? ` · Dibatalkan ${formatWaktuIndonesia(proses.dibatalkan_pada)}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {proses.status === 'pratinjau' && (
                <Button
                  onClick={handleKonfirmasi}
                  disabled={!proses.siap_konfirmasi || konfirmasiMutation.isPending}
                >
                  {konfirmasiMutation.isPending ? 'Mengonfirmasi...' : 'Konfirmasi Naik Kelas'}
                </Button>
              )}
              {proses.status !== 'dibatalkan' && (
                <Button
                  variant="danger"
                  onClick={handleBatal}
                  disabled={batalMutation.isPending}
                >
                  {batalMutation.isPending
                    ? 'Membatalkan...'
                    : proses.status === 'dikonfirmasi'
                      ? 'Batalkan Hasil Konfirmasi'
                      : 'Batalkan Pratinjau'}
                </Button>
              )}
            </div>
          </div>

          {/* Ringkasan */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-600">Total</p>
              <p className="text-xl font-bold text-slate-900">{proses.ringkasan.total}</p>
            </div>
            <div className="rounded border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xs text-emerald-800">Naik</p>
              <p className="text-xl font-bold text-emerald-900">{proses.ringkasan.naik}</p>
            </div>
            <div className="rounded border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs text-amber-800">Tinggal</p>
              <p className="text-xl font-bold text-amber-900">{proses.ringkasan.tinggal}</p>
            </div>
            <div className="rounded border border-sky-200 bg-sky-50 p-3">
              <p className="text-xs text-sky-800">Lulus</p>
              <p className="text-xl font-bold text-sky-900">{proses.ringkasan.lulus}</p>
            </div>
            <div className="rounded border border-slate-300 bg-slate-100 p-3">
              <p className="text-xs text-slate-700">Dikecualikan</p>
              <p className="text-xl font-bold text-slate-900">{proses.ringkasan.dikecualikan}</p>
            </div>
            <div
              className={`rounded border p-3 ${
                proses.ringkasan.belum_dipetakan > 0
                  ? 'border-red-300 bg-red-50'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <p className="text-xs text-slate-700">Belum Dipetakan</p>
              <p
                className={`text-xl font-bold ${
                  proses.ringkasan.belum_dipetakan > 0 ? 'text-red-800' : 'text-slate-900'
                }`}
              >
                {proses.ringkasan.belum_dipetakan}
              </p>
            </div>
          </div>

          {proses.status === 'pratinjau' && proses.ringkasan.belum_dipetakan > 0 && (
            <Alert variant="warning">
              Konfirmasi masih terkunci karena{' '}
              <strong>{proses.ringkasan.belum_dipetakan} siswa</strong> dengan keputusan Naik atau
              Tinggal belum memiliki kelas tujuan. Pastikan kelas tujuan tersedia di menu{' '}
              <Link to="/kelas" className="font-semibold underline">
                Kelas / Rombel
              </Link>{' '}
              untuk TP {proses.tahun_tujuan.nama}.
            </Alert>
          )}

          {/* Pemetaan Rombel Cepat */}
          {proses.status === 'pratinjau' && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Pemetaan Rombel Tujuan (Cepat per Kelas Asal)
              </h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Kelas Asal</th>
                      <th className="px-3 py-2">Naik / Tinggal / Lulus / Kecuali</th>
                      <th className="px-3 py-2">Belum Dipetakan</th>
                      <th className="px-3 py-2">Petakan Semua Siswa Naik ke</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {proses.pemetaan_rombel_ringkas.map((g) => {
                      const eligibleClasses = proses.kelas_tujuan_tersedia.filter(
                        (k) => k.tingkat > g.tingkat,
                      );
                      const chosen = bulkMapping[g.kelas_asal_id] ?? '';
                      return (
                        <tr key={g.kelas_asal_id}>
                          <td className="whitespace-nowrap px-3 py-2 font-semibold text-slate-900">
                            {g.nama_rombel} (Tkt {g.tingkat})
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                            {g.naik} / {g.tinggal} / {g.lulus} / {g.dikecualikan}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {g.belum_dipetakan > 0 ? (
                              <Badge variant="danger">{g.belum_dipetakan}</Badge>
                            ) : (
                              <Badge variant="success">Lengkap</Badge>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {g.naik > 0 ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={chosen}
                                  onChange={(e) =>
                                    setBulkMapping((prev) => ({
                                      ...prev,
                                      [g.kelas_asal_id]: e.target.value,
                                    }))
                                  }
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                                >
                                  <option value="">-- Pilih rombel --</option>
                                  {eligibleClasses.map((k) => (
                                    <option key={k.id} value={k.id}>
                                      {k.nama_rombel} (Tkt {k.tingkat})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={!chosen || bulkMapMutation.isPending}
                                  onClick={() =>
                                    bulkMapMutation.mutate({
                                      kelasAsalId: g.kelas_asal_id,
                                      kelasTujuanId: chosen,
                                      keputusanFilter: 'naik',
                                    })
                                  }
                                  className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                                >
                                  Terapkan
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-500">Tidak ada siswa naik</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Filter & Tabel Per Siswa */}
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={filterKelasAsal}
              onChange={(e) => setFilterKelasAsal(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="">Semua Kelas Asal</option>
              {proses.pemetaan_rombel_ringkas.map((g) => (
                <option key={g.kelas_asal_id} value={g.kelas_asal_id}>
                  {g.nama_rombel} (Tkt {g.tingkat})
                </option>
              ))}
            </select>
            <select
              value={filterKeputusan}
              onChange={(e) => setFilterKeputusan(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="">Semua Keputusan</option>
              <option value="naik">Naik</option>
              <option value="tinggal">Tinggal</option>
              <option value="lulus">Lulus</option>
              <option value="dikecualikan">Dikecualikan</option>
            </select>
            <span className="text-xs text-slate-600">
              Menampilkan <strong>{filteredItems.length}</strong> siswa
            </span>
          </div>

          <div className="max-h-[480px] overflow-auto rounded-md border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">NIS</th>
                  <th className="px-3 py-2.5">Nama Siswa</th>
                  <th className="px-3 py-2.5">Kelas Asal</th>
                  <th className="px-3 py-2.5">Keputusan</th>
                  <th className="px-3 py-2.5">Kelas Tujuan ({proses.tahun_tujuan.nama})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const locked = proses.status !== 'pratinjau' || updateItemMutation.isPending;
                  const opsiKelas = proses.kelas_tujuan_tersedia.filter((k) =>
                    item.keputusan === 'tinggal'
                      ? k.tingkat === item.kelas_asal.tingkat
                      : k.tingkat > item.kelas_asal.tingkat,
                  );
                  const perluKelas =
                    item.keputusan === 'naik' || item.keputusan === 'tinggal';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-3 py-2 font-mono">{item.nis}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        <Link to={`/siswa/${item.siswa_id}`} className="hover:underline">
                          {item.nama_lengkap}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {item.kelas_asal.nama_rombel} (Tkt {item.kelas_asal.tingkat})
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {proses.status === 'pratinjau' ? (
                          <select
                            disabled={locked}
                            value={item.keputusan}
                            onChange={(e) =>
                              updateItemMutation.mutate({
                                itemId: item.id,
                                keputusan: e.target.value as KeputusanNaikKelas,
                              })
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                          >
                            <option value="naik">Naik</option>
                            <option value="tinggal">Tinggal</option>
                            <option value="lulus">Lulus</option>
                            <option value="dikecualikan">Dikecualikan</option>
                          </select>
                        ) : (
                          <Badge
                            variant={
                              item.keputusan === 'naik'
                                ? 'success'
                                : item.keputusan === 'tinggal'
                                  ? 'warning'
                                  : item.keputusan === 'lulus'
                                    ? 'info'
                                    : 'neutral'
                            }
                          >
                            {KEPUTUSAN_LABEL[item.keputusan]}
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {!perluKelas ? (
                          <span className="text-slate-500">
                            {item.keputusan === 'lulus'
                              ? 'Tidak ditempatkan (Lulus)'
                              : 'Dikecualikan'}
                          </span>
                        ) : proses.status === 'pratinjau' ? (
                          <select
                            disabled={locked}
                            value={item.kelas_tujuan_id ?? ''}
                            onChange={(e) =>
                              updateItemMutation.mutate({
                                itemId: item.id,
                                kelasTujuanId: e.target.value || null,
                              })
                            }
                            className={`rounded border px-2 py-1 text-xs text-slate-900 ${
                              !item.kelas_tujuan_id
                                ? 'border-red-400 bg-red-50'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            <option value="">-- Pilih kelas tujuan --</option>
                            {opsiKelas.map((k) => (
                              <option key={k.id} value={k.id}>
                                {k.nama_rombel} (Tkt {k.tingkat})
                              </option>
                            ))}
                          </select>
                        ) : item.kelas_tujuan ? (
                          <span>
                            {item.kelas_tujuan.nama_rombel} (Tkt {item.kelas_tujuan.tingkat})
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Riwayat Proses Naik Kelas */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Proses Naik Kelas</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Dibuat</th>
                <th className="px-4 py-2.5">Tahun Asal → Tujuan</th>
                <th className="px-4 py-2.5">Jumlah Siswa</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(listData?.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    Belum ada proses naik kelas.
                  </td>
                </tr>
              ) : (
                listData!.items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      {formatWaktuIndonesia(p.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">
                      {p.tahun_asal.nama} → {p.tahun_tujuan.nama}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">{p.jumlah_siswa}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge
                        variant={
                          p.status === 'dikonfirmasi'
                            ? 'success'
                            : p.status === 'dibatalkan'
                              ? 'danger'
                              : 'info'
                        }
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => bukaProses(p.id)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                      >
                        Buka
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
