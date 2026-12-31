import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { getKelasList } from '../../api/kelas.api';
import type { SaveSiswaPayload, SiswaDetailData, StatusSiswa } from '../../api/siswa.api';
import { getTahunPelajaranList } from '../../api/tahun-pelajaran.api';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { FormField } from '../../components/FormField';
import {
  AGAMA_OPTIONS,
  STATUS_SISWA_BADGE,
  getTodayJakartaIso,
} from './siswa.constants';
import { siswaFormSchema, type SiswaFormValues } from './siswa.schema';

interface SiswaFormProps {
  mode: 'create' | 'edit';
  initialData?: SiswaDetailData;
  isSubmitting: boolean;
  serverError?: string | null;
  onCancel: () => void;
  onSubmitPayload: (payload: SaveSiswaPayload) => void;
}

function emptyToNull(val: string): string | null {
  const trimmed = val.trim();
  return trimmed === '' ? null : trimmed;
}

function buildDefaultValues(
  mode: 'create' | 'edit',
  initialData?: SiswaDetailData,
): SiswaFormValues {
  if (mode === 'edit' && initialData) {
    const ortu = initialData.orang_tua_wali;
    return {
      nis: initialData.nis ?? '',
      nisn: initialData.nisn ?? '',
      nik: initialData.nik ?? '',
      nama_lengkap: initialData.nama_lengkap ?? '',
      nama_panggilan: initialData.nama_panggilan ?? '',
      jenis_kelamin: initialData.jenis_kelamin ?? 'L',
      tempat_lahir: initialData.tempat_lahir ?? '',
      tanggal_lahir: initialData.tanggal_lahir ?? '',
      agama: initialData.agama ?? '',
      kewarganegaraan: initialData.kewarganegaraan ?? 'WNI',
      no_kk: initialData.no_kk ?? '',
      no_akta_lahir: initialData.no_akta_lahir ?? '',
      anak_ke: initialData.anak_ke != null ? String(initialData.anak_ke) : '',
      jumlah_saudara_kandung:
        initialData.jumlah_saudara_kandung != null
          ? String(initialData.jumlah_saudara_kandung)
          : '',
      kebutuhan_khusus: initialData.kebutuhan_khusus ?? '',
      alamat: initialData.alamat ?? '',
      rt: initialData.rt ?? '',
      rw: initialData.rw ?? '',
      desa_kelurahan: initialData.desa_kelurahan ?? '',
      kecamatan: initialData.kecamatan ?? '',
      kabupaten_kota: initialData.kabupaten_kota ?? '',
      provinsi: initialData.provinsi ?? '',
      kode_pos: initialData.kode_pos ?? '',
      hp_siswa: initialData.hp_siswa ?? '',
      tanggal_diterima: initialData.tanggal_diterima ?? '',
      kelas_saat_diterima: initialData.kelas_saat_diterima ?? '',
      sekolah_asal: initialData.sekolah_asal ?? '',
      no_dokumen_asal: initialData.no_dokumen_asal ?? '',
      status: initialData.status,
      jenis_masuk: 'masuk',
      tahun_pelajaran_id: initialData.kelas_saat_ini?.tahun_pelajaran_id ?? '',
      kelas_id: initialData.kelas_saat_ini?.kelas_id ?? '',
      ayah_nama: ortu?.ayah_nama ?? '',
      ayah_pendidikan: ortu?.ayah_pendidikan ?? '',
      ayah_pekerjaan: ortu?.ayah_pekerjaan ?? '',
      ayah_penghasilan: ortu?.ayah_penghasilan ?? '',
      ayah_nik: ortu?.ayah_nik ?? '',
      ibu_nama: ortu?.ibu_nama ?? '',
      ibu_pendidikan: ortu?.ibu_pendidikan ?? '',
      ibu_pekerjaan: ortu?.ibu_pekerjaan ?? '',
      ibu_penghasilan: ortu?.ibu_penghasilan ?? '',
      ibu_nik: ortu?.ibu_nik ?? '',
      wali_nama: ortu?.wali_nama ?? '',
      wali_pendidikan: ortu?.wali_pendidikan ?? '',
      wali_pekerjaan: ortu?.wali_pekerjaan ?? '',
      wali_penghasilan: ortu?.wali_penghasilan ?? '',
      wali_nik: ortu?.wali_nik ?? '',
      hp_orang_tua: ortu?.hp_orang_tua ?? '',
      alamat_orang_tua: ortu?.alamat_orang_tua ?? '',
    };
  }

  return {
    nis: '',
    nisn: '',
    nik: '',
    nama_lengkap: '',
    nama_panggilan: '',
    jenis_kelamin: 'L',
    tempat_lahir: '',
    tanggal_lahir: '',
    agama: '',
    kewarganegaraan: 'WNI',
    no_kk: '',
    no_akta_lahir: '',
    anak_ke: '',
    jumlah_saudara_kandung: '',
    kebutuhan_khusus: '',
    alamat: '',
    rt: '',
    rw: '',
    desa_kelurahan: '',
    kecamatan: '',
    kabupaten_kota: '',
    provinsi: '',
    kode_pos: '',
    hp_siswa: '',
    tanggal_diterima: getTodayJakartaIso(),
    kelas_saat_diterima: '',
    sekolah_asal: '',
    no_dokumen_asal: '',
    status: 'Aktif',
    jenis_masuk: 'masuk',
    tahun_pelajaran_id: '',
    kelas_id: '',
    ayah_nama: '',
    ayah_pendidikan: '',
    ayah_pekerjaan: '',
    ayah_penghasilan: '',
    ayah_nik: '',
    ibu_nama: '',
    ibu_pendidikan: '',
    ibu_pekerjaan: '',
    ibu_penghasilan: '',
    ibu_nik: '',
    wali_nama: '',
    wali_pendidikan: '',
    wali_pekerjaan: '',
    wali_penghasilan: '',
    wali_nik: '',
    hp_orang_tua: '',
    alamat_orang_tua: '',
  };
}

export function SiswaForm({
  mode,
  initialData,
  isSubmitting,
  serverError,
  onCancel,
  onSubmitPayload,
}: SiswaFormProps) {
  const { data: tahunData } = useQuery({
    queryKey: ['tahun-pelajaran'],
    queryFn: getTahunPelajaranList,
  });

  const tahunTersedia = useMemo(
    () => (tahunData?.items ?? []).filter((t) => t.status !== 'Ditutup'),
    [tahunData],
  );

  const tahunBerjalan = useMemo(
    () => tahunTersedia.find((t) => t.status === 'Berjalan') ?? tahunTersedia[0] ?? null,
    [tahunTersedia],
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SiswaFormValues>({
    resolver: zodResolver(siswaFormSchema),
    defaultValues: buildDefaultValues(mode, initialData),
  });

  const watchedTahunId = watch('tahun_pelajaran_id');
  const watchedKelasId = watch('kelas_id');
  const watchedStatus = watch('status');
  const watchedKelasSaatDiterima = watch('kelas_saat_diterima');

  // Set default tahun pelajaran ke tahun Berjalan saat tambah siswa
  useEffect(() => {
    if (mode === 'create' && !watchedTahunId && tahunBerjalan) {
      setValue('tahun_pelajaran_id', tahunBerjalan.id);
    }
  }, [mode, watchedTahunId, tahunBerjalan, setValue]);

  const { data: kelasData, isLoading: loadingKelas } = useQuery({
    queryKey: ['kelas-list', watchedTahunId],
    queryFn: () => getKelasList(watchedTahunId),
    enabled: Boolean(watchedTahunId),
  });

  const kelasAktifList = useMemo(
    () => (kelasData?.items ?? []).filter((k) => k.aktif),
    [kelasData],
  );

  // Auto-isi kelas_saat_diterima pada mode tambah bila masih kosong saat kelas dipilih
  useEffect(() => {
    if (mode === 'create' && watchedKelasId && !watchedKelasSaatDiterima.trim()) {
      const selected = kelasAktifList.find((k) => k.id === watchedKelasId);
      if (selected) {
        setValue('kelas_saat_diterima', selected.nama_rombel, { shouldValidate: true });
      }
    }
  }, [mode, watchedKelasId, watchedKelasSaatDiterima, kelasAktifList, setValue]);

  const isStatusKeluar =
    mode === 'edit' &&
    initialData != null &&
    ['Pindah', 'Lulus', 'Keluar'].includes(initialData.status);

  const handleFormSubmit = (values: SiswaFormValues) => {
    const payload: SaveSiswaPayload = {
      nis: values.nis.trim(),
      nisn: emptyToNull(values.nisn),
      nik: emptyToNull(values.nik),
      nama_lengkap: values.nama_lengkap.trim(),
      nama_panggilan: emptyToNull(values.nama_panggilan),
      jenis_kelamin: values.jenis_kelamin,
      tempat_lahir: values.tempat_lahir.trim(),
      tanggal_lahir: values.tanggal_lahir.trim(),
      agama: emptyToNull(values.agama),
      kewarganegaraan: emptyToNull(values.kewarganegaraan) ?? 'WNI',
      no_kk: emptyToNull(values.no_kk),
      no_akta_lahir: emptyToNull(values.no_akta_lahir),
      anak_ke: values.anak_ke.trim() === '' ? null : Number(values.anak_ke.trim()),
      jumlah_saudara_kandung:
        values.jumlah_saudara_kandung.trim() === ''
          ? null
          : Number(values.jumlah_saudara_kandung.trim()),
      kebutuhan_khusus: emptyToNull(values.kebutuhan_khusus),
      alamat: emptyToNull(values.alamat),
      rt: emptyToNull(values.rt),
      rw: emptyToNull(values.rw),
      desa_kelurahan: emptyToNull(values.desa_kelurahan),
      kecamatan: emptyToNull(values.kecamatan),
      kabupaten_kota: emptyToNull(values.kabupaten_kota),
      provinsi: emptyToNull(values.provinsi),
      kode_pos: emptyToNull(values.kode_pos),
      hp_siswa: emptyToNull(values.hp_siswa),
      tanggal_diterima: values.tanggal_diterima.trim(),
      kelas_saat_diterima: values.kelas_saat_diterima.trim(),
      sekolah_asal: emptyToNull(values.sekolah_asal),
      no_dokumen_asal: emptyToNull(values.no_dokumen_asal),
      orang_tua_wali: {
        ayah_nama: emptyToNull(values.ayah_nama),
        ayah_pendidikan: emptyToNull(values.ayah_pendidikan),
        ayah_pekerjaan: emptyToNull(values.ayah_pekerjaan),
        ayah_penghasilan: emptyToNull(values.ayah_penghasilan),
        ayah_nik: emptyToNull(values.ayah_nik),
        ibu_nama: emptyToNull(values.ibu_nama),
        ibu_pendidikan: emptyToNull(values.ibu_pendidikan),
        ibu_pekerjaan: emptyToNull(values.ibu_pekerjaan),
        ibu_penghasilan: emptyToNull(values.ibu_penghasilan),
        ibu_nik: emptyToNull(values.ibu_nik),
        wali_nama: emptyToNull(values.wali_nama),
        wali_pendidikan: emptyToNull(values.wali_pendidikan),
        wali_pekerjaan: emptyToNull(values.wali_pekerjaan),
        wali_penghasilan: emptyToNull(values.wali_penghasilan),
        wali_nik: emptyToNull(values.wali_nik),
        hp_orang_tua: emptyToNull(values.hp_orang_tua),
        alamat_orang_tua: emptyToNull(values.alamat_orang_tua),
      },
    };

    if (mode === 'create') {
      payload.status = values.status as 'Aktif' | 'Terdaftar';
      payload.jenis_masuk = values.jenis_masuk;
      payload.tahun_pelajaran_id = emptyToNull(values.tahun_pelajaran_id);
      payload.kelas_id = emptyToNull(values.kelas_id);
    } else if (!isStatusKeluar) {
      payload.status = values.status as StatusSiswa;
      // Kirim penempatan kelas bila tahun yang dipilih bukan tahun Ditutup
      const tahunDipilih = tahunData?.items.find((t) => t.id === values.tahun_pelajaran_id);
      if (tahunDipilih && tahunDipilih.status !== 'Ditutup') {
        payload.tahun_pelajaran_id = values.tahun_pelajaran_id;
        payload.kelas_id = emptyToNull(values.kelas_id);
      }
    }

    onSubmitPayload(payload);
  };

  const selectClass = (hasError?: boolean) =>
    `block w-full rounded-md border px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
        : 'border-slate-300 focus:border-slate-700 focus:ring-slate-200'
    }`;

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6" noValidate>
      {serverError && <Alert variant="error">{serverError}</Alert>}

      {Object.keys(errors).length > 0 && (
        <Alert variant="error">
          Masih ada isian yang belum lengkap atau tidak valid. Periksa kolom bertanda merah di
          bawah ini.
        </Alert>
      )}

      {/* 1. Identitas Siswa */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">1. Identitas Siswa</h2>
        <p className="mt-1 text-xs text-slate-600">
          Kolom bertanda <span className="font-semibold text-red-700">*</span> wajib diisi. NISN,
          NIK, No. KK, dan nomor HP disimpan sebagai teks utuh (nol di depan tetap terjaga).
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <FormField
            label="NIS"
            required
            type="text"
            placeholder="Contoh: 2627001"
            helperText="Unik seumur sistem, tidak dapat dipakai ulang."
            error={errors.nis?.message}
            {...register('nis')}
          />

          <FormField
            label="NISN"
            type="text"
            inputMode="numeric"
            maxLength={10}
            placeholder="10 digit, misal 0012345678"
            helperText="Opsional. 10 digit teks, masuk indikator kelengkapan."
            error={errors.nisn?.message}
            {...register('nisn')}
          />

          <FormField
            label="NIK Siswa"
            type="text"
            inputMode="numeric"
            maxLength={16}
            placeholder="16 digit NIK"
            helperText="Opsional. Tepat 16 digit teks."
            error={errors.nik?.message}
            {...register('nik')}
          />

          <div className="md:col-span-2">
            <FormField
              label="Nama Lengkap"
              required
              type="text"
              placeholder="Sesuai akta lahir / ijazah"
              error={errors.nama_lengkap?.message}
              {...register('nama_lengkap')}
            />
          </div>

          <FormField
            label="Nama Panggilan"
            type="text"
            placeholder="Opsional"
            error={errors.nama_panggilan?.message}
            {...register('nama_panggilan')}
          />

          <div className="space-y-1.5">
            <label htmlFor="jenis_kelamin" className="block text-sm font-medium text-slate-800">
              Jenis Kelamin <span className="text-red-700">*</span>
            </label>
            <select
              id="jenis_kelamin"
              className={selectClass(Boolean(errors.jenis_kelamin))}
              {...register('jenis_kelamin')}
            >
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
            {errors.jenis_kelamin && (
              <p className="text-xs font-medium text-red-700">{errors.jenis_kelamin.message}</p>
            )}
          </div>

          <FormField
            label="Tempat Lahir"
            required
            type="text"
            placeholder="Contoh: Bandung"
            error={errors.tempat_lahir?.message}
            {...register('tempat_lahir')}
          />

          <FormField
            label="Tanggal Lahir"
            required
            type="date"
            max={getTodayJakartaIso()}
            error={errors.tanggal_lahir?.message}
            {...register('tanggal_lahir')}
          />

          <div className="space-y-1.5">
            <label htmlFor="agama" className="block text-sm font-medium text-slate-800">
              Agama
            </label>
            <select id="agama" className={selectClass(Boolean(errors.agama))} {...register('agama')}>
              <option value="">-- Pilih Agama --</option>
              {AGAMA_OPTIONS.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-600">Dianjurkan; masuk indikator kelengkapan.</p>
            {errors.agama && (
              <p className="text-xs font-medium text-red-700">{errors.agama.message}</p>
            )}
          </div>

          <FormField
            label="Kewarganegaraan"
            type="text"
            placeholder="WNI"
            error={errors.kewarganegaraan?.message}
            {...register('kewarganegaraan')}
          />

          <FormField
            label="Nomor Kartu Keluarga (No. KK)"
            type="text"
            inputMode="numeric"
            maxLength={16}
            placeholder="Opsional, disimpan sebagai teks"
            error={errors.no_kk?.message}
            {...register('no_kk')}
          />

          <FormField
            label="Nomor Registrasi Akta Lahir"
            type="text"
            placeholder="Opsional"
            error={errors.no_akta_lahir?.message}
            {...register('no_akta_lahir')}
          />

          <FormField
            label="Anak Ke-"
            type="text"
            inputMode="numeric"
            placeholder="Misal: 1"
            error={errors.anak_ke?.message}
            {...register('anak_ke')}
          />

          <FormField
            label="Jumlah Saudara Kandung"
            type="text"
            inputMode="numeric"
            placeholder="Misal: 2"
            error={errors.jumlah_saudara_kandung?.message}
            {...register('jumlah_saudara_kandung')}
          />

          <FormField
            label="Kebutuhan Khusus"
            type="text"
            placeholder="Opsional, misal: Tidak ada"
            error={errors.kebutuhan_khusus?.message}
            {...register('kebutuhan_khusus')}
          />

          <FormField
            label="Nomor HP Siswa"
            type="text"
            inputMode="tel"
            placeholder="Contoh: 081234567890"
            error={errors.hp_siswa?.message}
            {...register('hp_siswa')}
          />
        </div>
      </section>

      {/* 2. Alamat Siswa */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">2. Alamat Tempat Tinggal</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="md:col-span-2 lg:col-span-4 space-y-1.5">
            <label htmlFor="alamat" className="block text-sm font-medium text-slate-800">
              Alamat Jalan / Dusun
            </label>
            <textarea
              id="alamat"
              rows={2}
              placeholder="Alamat lengkap tempat tinggal siswa (dianjurkan untuk kelengkapan data)"
              {...register('alamat')}
              className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          <FormField label="RT" type="text" maxLength={5} placeholder="001" error={errors.rt?.message} {...register('rt')} />
          <FormField label="RW" type="text" maxLength={5} placeholder="002" error={errors.rw?.message} {...register('rw')} />
          <FormField
            label="Desa / Kelurahan"
            type="text"
            error={errors.desa_kelurahan?.message}
            {...register('desa_kelurahan')}
          />
          <FormField
            label="Kecamatan"
            type="text"
            error={errors.kecamatan?.message}
            {...register('kecamatan')}
          />
          <FormField
            label="Kabupaten / Kota"
            type="text"
            error={errors.kabupaten_kota?.message}
            {...register('kabupaten_kota')}
          />
          <FormField
            label="Provinsi"
            type="text"
            error={errors.provinsi?.message}
            {...register('provinsi')}
          />
          <FormField
            label="Kode Pos"
            type="text"
            inputMode="numeric"
            maxLength={10}
            placeholder="40115"
            error={errors.kode_pos?.message}
            {...register('kode_pos')}
          />
        </div>
      </section>

      {/* 3. Orang Tua / Wali */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">3. Data Orang Tua dan Wali</h2>
        <p className="mt-1 text-xs text-slate-600">
          Nama ibu dan nomor HP orang tua/wali sangat dianjurkan karena masuk indikator kelengkapan
          data.
        </p>

        <div className="mt-5 space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Data Ayah</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <FormField label="Nama Ayah" type="text" error={errors.ayah_nama?.message} {...register('ayah_nama')} />
              <FormField
                label="NIK Ayah"
                type="text"
                inputMode="numeric"
                maxLength={16}
                placeholder="16 digit (opsional)"
                error={errors.ayah_nik?.message}
                {...register('ayah_nik')}
              />
              <FormField label="Pendidikan Ayah" type="text" placeholder="Misal: SMA / S1" error={errors.ayah_pendidikan?.message} {...register('ayah_pendidikan')} />
              <FormField label="Pekerjaan Ayah" type="text" error={errors.ayah_pekerjaan?.message} {...register('ayah_pekerjaan')} />
              <FormField label="Penghasilan Ayah" type="text" placeholder="Misal: Rp 2.000.000 - Rp 4.999.999" error={errors.ayah_penghasilan?.message} {...register('ayah_penghasilan')} />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-800">Data Ibu</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <FormField
                label="Nama Ibu"
                type="text"
                helperText="Dianjurkan; masuk indikator kelengkapan."
                error={errors.ibu_nama?.message}
                {...register('ibu_nama')}
              />
              <FormField
                label="NIK Ibu"
                type="text"
                inputMode="numeric"
                maxLength={16}
                placeholder="16 digit (opsional)"
                error={errors.ibu_nik?.message}
                {...register('ibu_nik')}
              />
              <FormField label="Pendidikan Ibu" type="text" placeholder="Misal: SMA / S1" error={errors.ibu_pendidikan?.message} {...register('ibu_pendidikan')} />
              <FormField label="Pekerjaan Ibu" type="text" error={errors.ibu_pekerjaan?.message} {...register('ibu_pekerjaan')} />
              <FormField label="Penghasilan Ibu" type="text" error={errors.ibu_penghasilan?.message} {...register('ibu_penghasilan')} />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-800">Data Wali (jika siswa tinggal bersama wali)</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <FormField label="Nama Wali" type="text" error={errors.wali_nama?.message} {...register('wali_nama')} />
              <FormField
                label="NIK Wali"
                type="text"
                inputMode="numeric"
                maxLength={16}
                placeholder="16 digit (opsional)"
                error={errors.wali_nik?.message}
                {...register('wali_nik')}
              />
              <FormField label="Pendidikan Wali" type="text" error={errors.wali_pendidikan?.message} {...register('wali_pendidikan')} />
              <FormField label="Pekerjaan Wali" type="text" error={errors.wali_pekerjaan?.message} {...register('wali_pekerjaan')} />
              <FormField label="Penghasilan Wali" type="text" error={errors.wali_penghasilan?.message} {...register('wali_penghasilan')} />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-800">Kontak Utama Orang Tua / Wali</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                label="Nomor HP Orang Tua / Wali"
                type="text"
                inputMode="tel"
                placeholder="Contoh: 081234567890"
                helperText="Satu nomor utama untuk dihubungi; masuk indikator kelengkapan."
                error={errors.hp_orang_tua?.message}
                {...register('hp_orang_tua')}
              />
              <div className="space-y-1.5">
                <label htmlFor="alamat_orang_tua" className="block text-sm font-medium text-slate-800">
                  Alamat Orang Tua / Wali
                </label>
                <textarea
                  id="alamat_orang_tua"
                  rows={2}
                  placeholder="Kosongkan jika sama dengan alamat siswa atau isi alamat lengkap"
                  {...register('alamat_orang_tua')}
                  className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Data Masuk & Penempatan Kelas */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">4. Data Masuk dan Penempatan Kelas</h2>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <FormField
            label="Tanggal Diterima"
            required
            type="date"
            error={errors.tanggal_diterima?.message}
            {...register('tanggal_diterima')}
          />

          <FormField
            label="Kelas Saat Diterima"
            required
            type="text"
            placeholder="Contoh: 7A atau Kelas VII"
            helperText="Teks tingkat/rombel saat pertama diterima."
            error={errors.kelas_saat_diterima?.message}
            {...register('kelas_saat_diterima')}
          />

          <FormField
            label="Sekolah Asal"
            type="text"
            placeholder="Nama SD / MI / SMP asal"
            error={errors.sekolah_asal?.message}
            {...register('sekolah_asal')}
          />

          <FormField
            label="Nomor Ijazah / Surat Pindah Asal"
            type="text"
            placeholder="Opsional"
            error={errors.no_dokumen_asal?.message}
            {...register('no_dokumen_asal')}
          />

          {mode === 'create' && (
            <div className="space-y-1.5">
              <label htmlFor="jenis_masuk" className="block text-sm font-medium text-slate-800">
                Jenis Penerimaan
              </label>
              <select id="jenis_masuk" className={selectClass(false)} {...register('jenis_masuk')}>
                <option value="masuk">Masuk Baru</option>
                <option value="mutasi_masuk">Mutasi Masuk (Pindahan)</option>
              </select>
              <p className="text-xs text-slate-600">
                Dicatat otomatis sebagai peristiwa awal di riwayat siswa.
              </p>
            </div>
          )}

          {isStatusKeluar ? (
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-slate-800">Status Siswa</span>
              <div className="pt-1">
                <Badge variant={STATUS_SISWA_BADGE[initialData.status].variant}>
                  {STATUS_SISWA_BADGE[initialData.status].label}
                </Badge>
              </div>
              <p className="text-xs text-slate-600">
                Perubahan status keluar/pindah/lulus dilakukan lewat menu Catat Mutasi / Status.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="status" className="block text-sm font-medium text-slate-800">
                Status Siswa <span className="text-red-700">*</span>
              </label>
              <select
                id="status"
                className={selectClass(Boolean(errors.status))}
                {...register('status')}
              >
                <option value="Aktif">Aktif (wajib memiliki kelas)</option>
                <option value="Terdaftar">Terdaftar (boleh belum ditempatkan)</option>
              </select>
              {errors.status && (
                <p className="text-xs font-medium text-red-700">{errors.status.message}</p>
              )}
            </div>
          )}
        </div>

        {!isStatusKeluar && (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-semibold text-slate-800">Penempatan Kelas / Rombel</h3>
            {tahunTersedia.length === 0 ? (
              <Alert variant="warning" className="mt-3">
                Belum ada tahun pelajaran yang terbuka (Berjalan / Persiapan / Aktif-koreksi). Minta
                Admin membuat tahun pelajaran Berjalan dan kelas terlebih dahulu, atau simpan dengan
                status <strong>Terdaftar</strong>.
              </Alert>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="tahun_pelajaran_id"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Tahun Pelajaran Penempatan
                  </label>
                  <select
                    id="tahun_pelajaran_id"
                    className={selectClass(false)}
                    value={watchedTahunId}
                    onChange={(e) => {
                      setValue('tahun_pelajaran_id', e.target.value);
                      setValue('kelas_id', '');
                    }}
                  >
                    <option value="">-- Pilih Tahun Pelajaran --</option>
                    {tahunTersedia.map((tp) => (
                      <option key={tp.id} value={tp.id}>
                        {tp.nama} ({tp.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="kelas_id" className="block text-sm font-medium text-slate-800">
                    Kelas / Rombel{' '}
                    {watchedStatus === 'Aktif' && <span className="text-red-700">*</span>}
                  </label>
                  <select
                    id="kelas_id"
                    disabled={!watchedTahunId || loadingKelas}
                    className={selectClass(Boolean(errors.kelas_id))}
                    value={watchedKelasId}
                    onChange={(e) =>
                      setValue('kelas_id', e.target.value, { shouldValidate: true })
                    }
                  >
                    <option value="">
                      {!watchedTahunId
                        ? '-- Pilih tahun pelajaran terlebih dahulu --'
                        : loadingKelas
                          ? 'Memuat daftar kelas...'
                          : kelasAktifList.length === 0
                            ? '-- Belum ada kelas aktif di tahun ini --'
                            : watchedStatus === 'Terdaftar'
                              ? '-- Belum ditempatkan --'
                              : '-- Pilih Kelas / Rombel --'}
                    </option>
                    {kelasAktifList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama_rombel} (Tingkat {k.tingkat})
                      </option>
                    ))}
                  </select>
                  {errors.kelas_id && (
                    <p className="text-xs font-medium text-red-700">{errors.kelas_id.message}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? 'Menyimpan...'
            : mode === 'create'
              ? 'Simpan Data Siswa'
              : 'Simpan Perubahan'}
        </Button>
      </div>
    </form>
  );
}
