# Cara memakai 5 prompt master

Acuan implementasi: `PRD_Aplikasi_Buku_Induk_Siswa_Digital_v1.2.md`

Desain UI visual **menyusul**. Sampai ada acuan desain, semua tahap memakai antarmuka fungsional: Bahasa Indonesia, rapi, mudah dipakai di desktop dan tablet, tanpa menunggu mockup.

## Urutan

Kerjakan berurutan. Jangan mulai tahap berikutnya sebelum tahap sebelumnya lulus kriteria selesai.

| Urutan | File prompt | Hasil yang harus jalan |
| --- | --- | --- |
| 1 | `01_TAHAP_1_FONDASI.md` | Project jalan, database siap, Admin awal bisa dibuat dan login |
| 2 | `02_TAHAP_2_DATA_MASTER.md` | Profil sekolah, tahun pelajaran, kelas, dan pengguna bisa dikelola |
| 3 | `03_TAHAP_3_DATA_SISWA.md` | Data siswa harian bisa ditambah, dicari, diubah, diarsipkan, dan dicatat mutasinya |
| 4 | `04_TAHAP_4_OPERASIONAL.md` | Impor Dapodik, dashboard, dan naik kelas massal berjalan |
| 5 | `05_TAHAP_5_KELUARAN.md` | Cetak PDF, ekspor cadangan, log aktivitas, dan uji A1–A12 |

## Cara menjalankan

1. Buka chat baru, atau lanjut di chat yang sama jika konteks tahap sebelumnya masih utuh.
2. Salin **seluruh isi** file prompt tahap yang sedang dikerjakan.
3. Tempel sebagai perintah.
4. Setelah selesai, uji kriteria selesai di prompt itu.
5. Baru lanjut ke prompt tahap berikutnya.

## Aturan bersama

- Jangan ubah keputusan produk PRD bagian 3.
- Jangan menambah fitur di luar lingkup PRD.
- Jika ada perbedaan tafsir, keputusan produk bagian 3 dan kebutuhan fungsional bagian 6 yang berlaku.
- Otorisasi peran dicek di server, bukan hanya disembunyikan di tampilan.
- NISN, NIK, No. KK, dan nomor telepon disimpan serta ditampilkan sebagai teks.
