<?php

namespace App\Services;

use App\Models\Pengguna;
use App\Models\SanksiAkun;

class SanksiService
{
    /**
     * ORMV-1-42: Ambil data formulir pemberian sanksi, riwayat pelanggaran organisasi, dan jumlah pelapor.
     */
    public function formSanksi(int $idLaporan): array
    {
        $dataSanksi = SanksiAkun::getDataSanksi($idLaporan);

        if (! $dataSanksi) {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        $ambangBatas = SanksiAkun::getAmbangBatas();
        $jumlahPelapor = $dataSanksi['jumlah_pelapor'];

        return [
            'data' => [
                'id_laporan'            => $dataSanksi['laporan']->id_laporan,
                'status_laporan'        => $dataSanksi['laporan']->status_laporan,
                'organisasi_terlapor'   => $dataSanksi['organisasi'],
                'jumlah_pelapor'        => $jumlahPelapor,
                'ambang_batas_pelapor'  => $ambangBatas,
                'memenuhi_ambang_batas' => $jumlahPelapor >= $ambangBatas,
                'riwayat_pelanggaran'   => $dataSanksi['riwayat_pelanggaran'],
                'opsi_fitur_dibatasi'     => SanksiAkun::opsiFiturDibatasi(),
                'opsi_jangka_waktu'       => range(SanksiAkun::MIN_JANGKA_WAKTU_PEMBATASAN, SanksiAkun::MAKS_JANGKA_WAKTU_PEMBATASAN),
                'durasi_penangguhan_hari' => SanksiAkun::DURASI_PENANGGUHAN_HARI,
                'opsi_sanksi'             => [
                    [
                        'tingkat' => SanksiAkun::TINGKAT_RENDAH,
                        'label'   => 'Rendah (Pembinaan)',
                        'bentuk'  => [SanksiAkun::BENTUK_PEMBINAAN],
                    ],
                    [
                        'tingkat' => SanksiAkun::TINGKAT_SEDANG,
                        'label'   => 'Sedang (Pembatasan Fitur)',
                        'bentuk'  => [SanksiAkun::BENTUK_PEMBATASAN_FITUR],
                    ],
                    [
                        'tingkat' => SanksiAkun::TINGKAT_TINGGI,
                        'label'   => 'Tinggi (Penangguhan / Penonaktifan Akun)',
                        'bentuk'  => [
                            SanksiAkun::BENTUK_PENANGGUHAN,
                            SanksiAkun::BENTUK_PENONAKTIFAN,
                        ],
                    ],
                ],
            ],
        ];
    }

    /**
     * ORMV-1-42: Validasi kelengkapan sanksi, periksa ambang batas pelapor, dan terapkan sanksi akun.
     */
    public function beriSanksi(int $idLaporan, array $input, Pengguna $admin): array
    {
        $tingkat = isset($input['tingkat']) ? trim((string) $input['tingkat']) : '';
        $bentuk = isset($input['bentuk']) ? trim((string) $input['bentuk']) : '';
        $fitur = isset($input['fitur']) ? trim((string) $input['fitur']) : null;
        $jangkaWaktuRaw = $input['jangka_waktu'] ?? null;
        $keterangan = isset($input['keterangan']) ? trim((string) $input['keterangan']) : null;

        // 1. Validasi kelengkapan & kesesuaian tingkat serta bentuk sanksi
        if (! in_array($tingkat, [
            SanksiAkun::TINGKAT_RENDAH,
            SanksiAkun::TINGKAT_SEDANG,
            SanksiAkun::TINGKAT_TINGGI,
        ], true)) {
            return [
                'error'  => 'Tingkat sanksi wajib dipilih (rendah, sedang, atau tinggi)',
                'status' => 422,
            ];
        }

        if ($tingkat === SanksiAkun::TINGKAT_RENDAH && $bentuk !== SanksiAkun::BENTUK_PEMBINAAN) {
            return [
                'error'  => 'Bentuk sanksi untuk tingkat rendah harus berupa pembinaan',
                'status' => 422,
            ];
        }

        $jangkaWaktu = null;
        if ($tingkat === SanksiAkun::TINGKAT_SEDANG) {
            if ($bentuk !== SanksiAkun::BENTUK_PEMBATASAN_FITUR) {
                return [
                    'error'  => 'Bentuk sanksi untuk tingkat sedang harus berupa pembatasan_fitur',
                    'status' => 422,
                ];
            }

            if ($fitur === null || $fitur === '') {
                return [
                    'error'  => 'Fitur yang dibatasi wajib diisi untuk sanksi pembatasan fitur',
                    'status' => 422,
                ];
            }

            $fiturNormal = strtolower($fitur);
            if (! array_key_exists($fiturNormal, SanksiAkun::DAFTAR_FITUR_DIBATASI)) {
                return [
                    'error'  => 'Fitur yang dibatasi tidak valid. Pilihan: ' . implode(', ', array_keys(SanksiAkun::DAFTAR_FITUR_DIBATASI)),
                    'status' => 422,
                ];
            }
            $fitur = $fiturNormal;

            $jangkaWaktuValid = is_bool($jangkaWaktuRaw)
                ? false
                : filter_var($jangkaWaktuRaw, FILTER_VALIDATE_INT, [
                    'options' => [
                        'min_range' => SanksiAkun::MIN_JANGKA_WAKTU_PEMBATASAN,
                        'max_range' => SanksiAkun::MAKS_JANGKA_WAKTU_PEMBATASAN,
                    ],
                ]);

            if ($jangkaWaktuValid === false) {
                return [
                    'error'  => 'Jangka waktu pembatasan fitur harus berupa bilangan bulat antara 1 sampai 7 hari',
                    'status' => 422,
                ];
            }

            $jangkaWaktu = $jangkaWaktuValid;
        }

        if ($tingkat === SanksiAkun::TINGKAT_TINGGI
            && ! in_array($bentuk, [SanksiAkun::BENTUK_PENANGGUHAN, SanksiAkun::BENTUK_PENONAKTIFAN], true)) {
            return [
                'error'  => 'Bentuk sanksi untuk tingkat tinggi harus berupa penangguhan atau penonaktifan',
                'status' => 422,
            ];
        }

        // 2. Ambil data laporan & organisasi terlapor
        $dataSanksi = SanksiAkun::getDataSanksi($idLaporan);
        if (! $dataSanksi) {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        // 3. Periksa jumlah pelapor terhadap ambang batas pelapor
        $ambangBatas = SanksiAkun::getAmbangBatas();
        $jumlahPelapor = $dataSanksi['jumlah_pelapor'];

        if ($jumlahPelapor < $ambangBatas) {
            return [
                'error'  => 'Ambang batas pelapor belum tercapai',
                'status' => 422,
                'meta'   => [
                    'jumlah_pelapor'       => $jumlahPelapor,
                    'ambang_batas_pelapor' => $ambangBatas,
                ],
            ];
        }

        // 4. Simpan sanksi dan terapkan ke akun organisasi
        $hasil = SanksiAkun::simpanSanksi(
            $dataSanksi['id_organisasi'],
            $idLaporan,
            $tingkat,
            $bentuk,
            $fitur,
            $jangkaWaktu,
            (int) $admin->id_pengguna,
            $keterangan
        );

        if ($hasil['status'] === 'organisasi_not_found' || $hasil['status'] === 'akun_not_found') {
            return [
                'error'  => 'Akun organisasi terlapor tidak ditemukan',
                'status' => 404,
            ];
        }

        return [
            'data' => [
                'sanksi'              => $hasil['sanksi'],
                'riwayat_pelanggaran' => $hasil['riwayat_pelanggaran'],
                'pembatasan_fitur'    => $hasil['pembatasan_fitur'],
                'akun_organisasi'     => $hasil['akun_organisasi'],
                'notifikasi'          => $hasil['notifikasi'],
            ],
        ];
    }
}