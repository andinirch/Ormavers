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
                'id_alasan_pelaporan' => 1,
                'nama_alasan'         => 'Informasi acara palsu atau menyesatkan',
                'deskripsi'           => 'Konten memuat informasi acara yang tidak benar, manipulatif, atau menyesatkan pengguna.',
            ],
            [
                'id_alasan_pelaporan' => 2,
                'nama_alasan'         => 'Kampanye politik praktis',
                'deskripsi'           => 'Konten berisi aktivitas atau promosi kampanye politik praktis yang dilarang di lingkungan kampus.',
            ],
            [
                'id_alasan_pelaporan' => 3,
                'nama_alasan'         => 'Spam atau promosi tidak relevan',
                'deskripsi'           => 'Konten berupa spam, pengulangan tidak wajar, atau promosi di luar kegiatan organisasi.',
            ],
            [
                'id_alasan_pelaporan' => 4,
                'nama_alasan'         => 'Mengandung unsur SARA atau ujaran kebencian',
                'deskripsi'           => 'Konten mengandung diskriminasi suku, agama, ras, antargolongan, atau ujaran kebencian.',
            ],
            [
                'id_alasan_pelaporan' => 5,
                'nama_alasan'         => 'Konten tidak pantas atau melanggar aturan',
                'deskripsi'           => 'Konten tidak pantas atau melanggar tata tertib maupun ketentuan platform.',
            ],
            [
                'id_alasan_pelaporan' => 6,
                'nama_alasan'         => 'Lainnya',
                'deskripsi'           => 'Alasan pelaporan lainnya di luar kategori yang tersedia.',
            ],
        ];

        $now = now();

        foreach ($daftarAlasan as $item) {
            DB::table('alasan_pelaporan')->updateOrInsert(
                ['id_alasan_pelaporan' => $item['id_alasan_pelaporan']],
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