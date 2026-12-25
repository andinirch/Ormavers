<?php

namespace App\Services;

use App\Models\Pengguna;
use App\Models\SanksiAkun;

class AkunSanksiService
{
    /**
     * Normalisasi parameter aksi ke konstanta resmi.
     */
    protected function normalizeAksi(?string $aksi): ?string
    {
        $value = strtolower(trim((string) $aksi));

        return match ($value) {
            'aktifkan_akun', 'aktifkan', 'aktifkan_kembali'     => SanksiAkun::AKSI_AKTIFKAN_AKUN,
            'cabut_pembatasan', 'cabut_pembatasan_fitur', 'cabut' => SanksiAkun::AKSI_CABUT_PEMBATASAN,
            default                                               => null,
        };
    }

    /**
     * ORMV-1-43: Ambil daftar akun organisasi yang dikenai sanksi.
     */
    public function daftarAkunDikenaiSanksi(): array
    {
        $items = SanksiAkun::getAkunDikenaiSanksi();

        return [
            'empty' => count($items) === 0,
            'items' => $items,
        ];
    }

    /**
     * ORMV-1-43: Ambil detail akun organisasi dan status sanksinya.
     */
    public function detailSanksiAkun(int $idOrganisasi): array
    {
        $detail = SanksiAkun::getDetailSanksi($idOrganisasi);

        if (! $detail) {
            return [
                'error'  => 'Organisasi tidak ditemukan',
                'status' => 404,
            ];
        }

        return [
            'data' => $detail,
        ];
    }

    /**
     * ORMV-1-43: Siapkan dialog konfirmasi sebelum mengaktifkan kembali akun atau mencabut pembatasan fitur.
     */
    public function konfirmasiAktifkan(int $idOrganisasi, ?string $aksiRaw): array
    {
        $detail = SanksiAkun::getDetailSanksi($idOrganisasi);

        if (! $detail) {
            return [
                'error'  => 'Organisasi tidak ditemukan',
                'status' => 404,
            ];
        }

        $aksi = $this->normalizeAksi($aksiRaw);

        // Jika parameter aksi tidak dikirim dan hanya ada satu jenis sanksi aktif, tentukan otomatis
        if ($aksi === null && ($aksiRaw === null || trim($aksiRaw) === '')) {
            if ($detail['bisa_aktifkan_akun'] && ! $detail['bisa_cabut_pembatasan']) {
                $aksi = SanksiAkun::AKSI_AKTIFKAN_AKUN;
            } elseif ($detail['bisa_cabut_pembatasan'] && ! $detail['bisa_aktifkan_akun']) {
                $aksi = SanksiAkun::AKSI_CABUT_PEMBATASAN;
            }
        }

        if ($aksi === null) {
            return [
                'error'  => 'Aksi wajib dipilih (aktifkan_akun atau cabut_pembatasan)',
                'status' => 422,
            ];
        }

        if ($aksi === SanksiAkun::AKSI_AKTIFKAN_AKUN && ! $detail['bisa_aktifkan_akun']) {
            return [
                'error'  => 'Akun organisasi tidak dalam status ditangguhkan atau dinonaktifkan',
                'status' => 422,
            ];
        }

        if ($aksi === SanksiAkun::AKSI_CABUT_PEMBATASAN && ! $detail['bisa_cabut_pembatasan']) {
            return [
                'error'  => 'Organisasi tidak memiliki pembatasan fitur yang aktif',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'id_organisasi'    => $detail['id_organisasi'],
                'nama_organisasi'  => $detail['nama_organisasi'],
                'aksi'             => $aksi,
                'status_akun'      => $detail['status_akun'],
                'pembatasan_fitur' => $detail['pembatasan_fitur'],
                'pesan_konfirmasi' => $aksi === SanksiAkun::AKSI_AKTIFKAN_AKUN
                    ? 'Apakah Anda yakin ingin mengaktifkan kembali akun organisasi ini? Akun akan diwajibkan mencentang pernyataan kepatuhan pada login berikutnya.'
                    : 'Apakah Anda yakin ingin mencabut pembatasan fitur pada akun organisasi ini?',
            ],
        ];
    }

    /**
     * ORMV-1-43: Eksekusi pengaktifan kembali akun atau pencabutan pembatasan fitur.
     */
    public function aktifkanKembali(int $idOrganisasi, ?string $aksiRaw, Pengguna $admin): array
    {
        $aksi = $this->normalizeAksi($aksiRaw);

        if ($aksi === null && ($aksiRaw === null || trim($aksiRaw) === '')) {
            $detail = SanksiAkun::getDetailSanksi($idOrganisasi);
            if (! $detail) {
                return [
                    'error'  => 'Organisasi tidak ditemukan',
                    'status' => 404,
                ];
            }

            if ($detail['bisa_aktifkan_akun'] && ! $detail['bisa_cabut_pembatasan']) {
                $aksi = SanksiAkun::AKSI_AKTIFKAN_AKUN;
            } elseif ($detail['bisa_cabut_pembatasan'] && ! $detail['bisa_aktifkan_akun']) {
                $aksi = SanksiAkun::AKSI_CABUT_PEMBATASAN;
            }
        }

        if ($aksi === null) {
            return [
                'error'  => 'Aksi wajib dipilih (aktifkan_akun atau cabut_pembatasan)',
                'status' => 422,
            ];
        }

        $hasil = SanksiAkun::aktifkanKembali($idOrganisasi, $aksi, (int) $admin->id_pengguna);

        if ($hasil['status'] === 'not_found' || $hasil['status'] === 'akun_not_found') {
            return [
                'error'  => 'Organisasi atau akun organisasi tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'akun_tidak_terkunci') {
            return [
                'error'  => 'Akun organisasi tidak dalam status ditangguhkan atau dinonaktifkan',
                'status' => 422,
            ];
        }

        if ($hasil['status'] === 'tidak_ada_pembatasan') {
            return [
                'error'  => 'Organisasi tidak memiliki pembatasan fitur yang aktif',
                'status' => 422,
            ];
        }

        if ($hasil['status'] === 'invalid_aksi') {
            return [
                'error'  => 'Aksi tidak valid',
                'status' => 422,
            ];
        }

        $pesan = $aksi === SanksiAkun::AKSI_AKTIFKAN_AKUN
            ? 'Akun organisasi berhasil diaktifkan kembali'
            : 'Pembatasan fitur berhasil dicabut';

        return [
            'message' => $pesan,
            'data'    => $hasil['detail'],
        ];
    }
}