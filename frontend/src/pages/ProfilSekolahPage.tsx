import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extractApiErrorMessage } from '../api/client';
import {
  getSekolah,
  postUploadLogoSekolah,
  putSekolah,
  type JenjangSekolah,
} from '../api/sekolah.api';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import {
  JENJANG_OPTIONS,
  profilSekolahSchema,
  type ProfilSekolahFormValues,
} from '../features/sekolah/schemas';
import { formatWaktuIndonesia } from '../utils/date';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_MIMES = new Set(['image/jpeg', 'image/png']);

export function ProfilSekolahPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [logoClientError, setLogoClientError] = useState<string | null>(null);
  const [logoSuccess, setLogoSuccess] = useState<string | null>(null);
  const [profilSuccess, setProfilSuccess] = useState<string | null>(null);
  const [logoVersion, setLogoVersion] = useState<number>(Date.now());

  const {
    data: sekolah,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['sekolah'],
    queryFn: getSekolah,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfilSekolahFormValues>({
    resolver: zodResolver(profilSekolahSchema),
    defaultValues: {
      nama: '',
      npsn: '',
      alamat: '',
      kabupaten_kota: '',
      provinsi: '',
      nama_kepala_sekolah: '',
      nip_kepala_sekolah: '',
      telepon: '',
      email: '',
      jenjang: '',
    },
  });

  useEffect(() => {
    if (sekolah) {
      reset({
        nama: sekolah.nama ?? '',
        npsn: sekolah.npsn ?? '',
        alamat: sekolah.alamat ?? '',
        kabupaten_kota: sekolah.kabupaten_kota ?? '',
        provinsi: sekolah.provinsi ?? '',
        nama_kepala_sekolah: sekolah.nama_kepala_sekolah ?? '',
        nip_kepala_sekolah: sekolah.nip_kepala_sekolah ?? '',
        telepon: sekolah.telepon ?? '',
        email: sekolah.email ?? '',
        jenjang: (sekolah.jenjang ?? '') as ProfilSekolahFormValues['jenjang'],
      });
    }
  }, [sekolah, reset]);

  const saveMutation = useMutation({
    mutationFn: (values: ProfilSekolahFormValues) =>
      putSekolah({
        nama: values.nama,
        npsn: values.npsn,
        alamat: values.alamat,
        kabupaten_kota: values.kabupaten_kota,
        provinsi: values.provinsi,
        nama_kepala_sekolah: values.nama_kepala_sekolah,
        nip_kepala_sekolah: values.nip_kepala_sekolah || null,
        telepon: values.telepon || null,
        email: values.email || null,
        jenjang: (values.jenjang || null) as JenjangSekolah | null,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['sekolah'], updated);
      setProfilSuccess('Profil sekolah berhasil disimpan.');
    },
    onError: () => {
      setProfilSuccess(null);
    },
  });

  const uploadLogoMutation = useMutation({
    mutationFn: postUploadLogoSekolah,
    onSuccess: (updated) => {
      queryClient.setQueryData(['sekolah'], updated);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setLogoClientError(null);
      setLogoVersion(Date.now());
      setLogoSuccess('Logo sekolah berhasil diunggah.');
    },
    onError: () => {
      setLogoSuccess(null);
    },
  });

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setLogoSuccess(null);
    setLogoClientError(null);
    uploadLogoMutation.reset();

    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const validExt =
      lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png');
    if (!validExt || !ALLOWED_LOGO_MIMES.has(file.type.toLowerCase())) {
      setSelectedFile(null);
      setLogoClientError('Format logo harus berupa berkas gambar JPG atau PNG.');
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setSelectedFile(null);
      setLogoClientError('Ukuran berkas logo melebihi batas maksimal 2 MB.');
      return;
    }

    setSelectedFile(file);
  };

  const handleUploadLogo = () => {
    if (!selectedFile) {
      setLogoClientError('Pilih berkas logo JPG atau PNG terlebih dahulu.');
      return;
    }
    setLogoClientError(null);
    uploadLogoMutation.mutate(selectedFile);
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
        Memuat profil sekolah...
      </div>
    );
  }

  if (isError) {
    return (
      <Alert variant="error">
        {extractApiErrorMessage(error, 'Gagal memuat profil sekolah.')}
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Profil Sekolah</h1>
          <p className="mt-1 text-sm text-slate-600">
            Identitas satuan pendidikan ini dipakai pada kop dan kaki cetakan Buku Induk Siswa.
          </p>
        </div>
        {sekolah && (
          <Badge variant={sekolah.siap_cetak ? 'success' : 'warning'}>
            {sekolah.siap_cetak ? 'Siap Cetak PDF' : 'Belum Siap Cetak PDF'}
          </Badge>
        )}
      </div>

      {sekolah && !sekolah.siap_cetak && (
        <Alert variant="warning">
          Profil sekolah belum lengkap untuk pencetakan PDF. Nama sekolah dan nama kepala sekolah
          wajib diisi sebelum cetak pertama.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="border-b border-slate-200 pb-3 text-base font-semibold text-slate-900">
            Identitas Sekolah
          </h2>

          {profilSuccess && (
            <Alert variant="success" className="mt-4">
              {profilSuccess}
            </Alert>
          )}
          {saveMutation.isError && (
            <Alert variant="error" className="mt-4">
              {extractApiErrorMessage(saveMutation.error, 'Gagal menyimpan profil sekolah.')}
            </Alert>
          )}

          <form
            onSubmit={handleSubmit((values) => {
              setProfilSuccess(null);
              saveMutation.mutate(values);
            })}
            className="mt-4 space-y-4"
            noValidate
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Nama sekolah"
                required
                placeholder="Contoh: SDN 01 Nusantara"
                error={errors.nama?.message}
                {...register('nama')}
              />
              <FormField
                label="NPSN"
                required
                placeholder="Contoh: 20101234"
                error={errors.npsn?.message}
                {...register('npsn')}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="alamat" className="block text-sm font-medium text-slate-800">
                Alamat sekolah <span className="text-red-700">*</span>
              </label>
              <textarea
                id="alamat"
                rows={3}
                aria-invalid={Boolean(errors.alamat)}
                placeholder="Jalan, nomor, RT/RW, kelurahan/desa, kecamatan"
                className={`block w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.alamat
                    ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
                    : 'border-slate-300 focus:border-slate-700 focus:ring-slate-200'
                }`}
                {...register('alamat')}
              />
              {errors.alamat && (
                <p className="text-xs font-medium text-red-700">{errors.alamat.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Kabupaten / Kota"
                required
                placeholder="Contoh: Kota Yogyakarta"
                error={errors.kabupaten_kota?.message}
                {...register('kabupaten_kota')}
              />
              <FormField
                label="Provinsi"
                required
                placeholder="Contoh: DI Yogyakarta"
                error={errors.provinsi?.message}
                {...register('provinsi')}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Nama kepala sekolah"
                required
                placeholder="Nama lengkap beserta gelar"
                error={errors.nama_kepala_sekolah?.message}
                {...register('nama_kepala_sekolah')}
              />
              <FormField
                label="NIP kepala sekolah"
                placeholder="Opsional (disimpan sebagai teks)"
                error={errors.nip_kepala_sekolah?.message}
                {...register('nip_kepala_sekolah')}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="jenjang" className="block text-sm font-medium text-slate-800">
                  Jenjang
                </label>
                <select
                  id="jenjang"
                  className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200"
                  {...register('jenjang')}
                >
                  {JENJANG_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {errors.jenjang && (
                  <p className="text-xs font-medium text-red-700">{errors.jenjang.message}</p>
                )}
              </div>

              <FormField
                label="Telepon"
                placeholder="Opsional"
                error={errors.telepon?.message}
                {...register('telepon')}
              />

              <FormField
                label="Email"
                type="email"
                placeholder="Opsional"
                error={errors.email?.message}
                {...register('email')}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-600">
                Terakhir diperbarui: {formatWaktuIndonesia(sekolah?.updated_at)}
                {sekolah?.updated_by ? ` oleh ${sekolah.updated_by.nama}` : ''}
              </p>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Profil Sekolah'}
              </Button>
            </div>
          </form>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="border-b border-slate-200 pb-3 text-base font-semibold text-slate-900">
            Logo Sekolah
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Opsional. Format berkas JPG atau PNG dengan ukuran maksimal 2 MB. Nama berkas otomatis
            diubah menjadi UUID saat disimpan di server.
          </p>

          <div className="mt-4 flex flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 p-4">
            {sekolah?.logo_url ? (
              <img
                src={`${sekolah.logo_url}?v=${logoVersion}`}
                alt="Logo sekolah"
                className="h-32 w-32 object-contain"
              />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded border border-slate-200 bg-white text-center text-xs text-slate-500">
                Belum ada logo
              </div>
            )}
          </div>

          {logoSuccess && (
            <Alert variant="success" className="mt-4">
              {logoSuccess}
            </Alert>
          )}
          {logoClientError && (
            <Alert variant="error" className="mt-4">
              {logoClientError}
            </Alert>
          )}
          {uploadLogoMutation.isError && (
            <Alert variant="error" className="mt-4">
              {extractApiErrorMessage(uploadLogoMutation.error, 'Gagal mengunggah logo.')}
            </Alert>
          )}

          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="logo-upload" className="block text-sm font-medium text-slate-800">
                Pilih berkas logo
              </label>
              <input
                ref={fileInputRef}
                id="logo-upload"
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleFileChange}
                className="mt-1.5 block w-full text-xs text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-800 hover:file:bg-slate-100"
              />
              {selectedFile && (
                <p className="mt-1 text-xs text-slate-600">
                  Berkas terpilih: {selectedFile.name} (
                  {(selectedFile.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>

            <Button
              variant="secondary"
              onClick={handleUploadLogo}
              disabled={!selectedFile || uploadLogoMutation.isPending}
              className="w-full"
            >
              {uploadLogoMutation.isPending ? 'Mengunggah...' : 'Unggah Logo'}
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
