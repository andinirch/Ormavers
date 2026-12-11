<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class AlasanPelaporanSeeder extends Seeder
{
    public function run(): void
    {
        $daftarAlasan = [
            [
                'nama_alasan' => 'Konten Tidak Pantas / SARA',
                'deskripsi'   => 'Konten mengandung ujaran kebencian, diskriminasi SARA, atau materi tidak pantas.',
            ],
            [
                'nama_alasan' => 'Informasi Palsu / Menyesatkan',
                'deskripsi'   => 'Konten memuat informasi kegiatan atau portofolio yang palsu atau menyesatkan.',
            ],
            [
                'nama_alasan' => 'Spam atau Penipuan',
                'deskripsi'   => 'Konten terindikasi spam, tautan berbahaya, atau penipuan.',
            ],
            [
                'nama_alasan' => 'Pelanggaran Hak Cipta / Plagiarisme',
                'deskripsi'   => 'Konten menggunakan karya, poster, atau dokumentasi pihak lain tanpa izin.',
            ],
            [
                'nama_alasan' => 'Lainnya',
                'deskripsi'   => 'Alasan pelanggaran lainnya yang dijelaskan pada kolom keterangan.',
            ],
        ];

        $now = now();

        foreach ($daftarAlasan as $item) {
            DB::table('alasan_pelaporan')->updateOrInsert(
                ['nama_alasan' => $item['nama_alasan']],
                [
                    'nama_alasan'     => $item['nama_alasan'],
                    'deskripsi'       => $item['deskripsi'],
                    'dibuat_pada'     => $now,
                    'diperbarui_pada' => $now,
                ]
            );
        }
    }
}
