<?php

namespace App\Services;

use App\Models\Event;
use App\Models\LaporanKonten;
use App\Models\Organisasi;
use App\Models\Pengguna;
use App\Models\Portofolio;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class LaporanService
{
    /**
     * Dapatkan organisasi aktif milik akun pengguna yang sedang login.
     */
    public function getOrganisasiAktif(Pengguna $pengguna): ?Organisasi
    {
        if ($pengguna->peran !== 'akun_organisasi') {
            return null;
        }

        $organisasi = Organisasi::where('id_akun_organisasi', $pengguna->id_pengguna)->first();

        if (! $organisasi || $organisasi->status_organisasi !== 'aktif') {
            return null;
        }

        return $organisasi;
    }

    /**
     * Cari konten target (event atau portofolio) dan informasi organisasi pemiliknya.
     */
    protected function resolveTargetKonten(string $jenisKonten, int $idKonten): ?array
    {
        if ($jenisKonten === LaporanKonten::JENIS_EVENT) {
            $event = Event::with('organisasi:id_organisasi,nama_organisasi')->find($idKonten);
            if (! $event) {
                return null;
            }

            return [
                'id_organisasi_pemilik' => (int) $event->id_organisasi,
                'ringkasan'             => [
                    'jenis_konten' => LaporanKonten::JENIS_EVENT,
                    'id_konten'    => (int) $event->id,
                    'judul'        => $event->judul,
                    'organisasi'   => [
                        'id_organisasi'   => $event->organisasi?->id_organisasi,
                        'nama_organisasi' => $event->organisasi?->nama_organisasi,
                    ],
                ],
            ];
        }

        if ($jenisKonten === LaporanKonten::JENIS_PORTOFOLIO) {
            $portofolio = Portofolio::with('organisasi:id_organisasi,nama_organisasi')->find($idKonten);
            if (! $portofolio) {
                return null;
            }

            return [
                'id_organisasi_pemilik' => (int) $portofolio->id_organisasi,
                'ringkasan'             => [
                    'jenis_konten' => LaporanKonten::JENIS_PORTOFOLIO,
                    'id_konten'    => (int) $portofolio->id_portofolio,
                    'judul'        => $portofolio->judul,
                    'organisasi'   => [
                        'id_organisasi'   => $portofolio->organisasi?->id_organisasi,
                        'nama_organisasi' => $portofolio->organisasi?->nama_organisasi,
                    ],
                ],
            ];
        }

        return null;
    }

    /**
     * ORMV-1-36: Ambil data form pelaporan konten (validasi akses, cek riwayat, & daftar alasan).
     */
    public function formLaporan(Pengguna $pengguna, ?string $jenisKonten, mixed $idKonten): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Hanya akun organisasi aktif yang dapat melaporkan konten',
                'status' => 403,
            ];
        }

        if (! in_array($jenisKonten, [LaporanKonten::JENIS_EVENT, LaporanKonten::JENIS_PORTOFOLIO], true)) {
            return [
                'error'  => 'Jenis konten harus berupa event atau portofolio',
                'status' => 422,
            ];
        }

        if (! is_numeric($idKonten) || (int) $idKonten < 1) {
            return [
                'error'  => 'ID konten tidak valid',
                'status' => 422,
            ];
        }

        $idTarget = (int) $idKonten;
        $target = $this->resolveTargetKonten($jenisKonten, $idTarget);
        if (! $target) {
            return [
                'error'  => 'Konten yang akan dilaporkan tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($target['id_organisasi_pemilik'] === (int) $organisasi->id_organisasi) {
            return [
                'error'  => 'Anda tidak dapat melaporkan konten milik organisasi sendiri',
                'status' => 403,
            ];
        }

        if (LaporanKonten::cekSudahDilaporkan((int) $organisasi->id_organisasi, $jenisKonten, $idTarget)) {
            return [
                'error'  => 'Anda sudah pernah melaporkan konten ini sebelumnya',
                'status' => 409,
            ];
        }

        $alasanPelaporan = LaporanKonten::getAlasanPelaporan();

        return [
            'data' => [
                'target_konten'    => $target['ringkasan'],
                'alasan_pelaporan' => $alasanPelaporan,
            ],
        ];
    }

    /**
     * ORMV-1-36: Kirim laporan konten dan gabungkan ke kasus laporan konten yang sama.
     */
    public function kirimLaporan(Pengguna $pengguna, array $data, ?UploadedFile $buktiFile = null): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);
        if (! $organisasi) {
            return [
                'error'  => 'Hanya akun organisasi aktif yang dapat melaporkan konten',
                'status' => 403,
            ];
        }

        $jenisKonten = $data['jenis_konten'];
        $idKonten = (int) $data['id_konten'];

        $target = $this->resolveTargetKonten($jenisKonten, $idKonten);
        if (! $target) {
            return [
                'error'  => 'Konten yang akan dilaporkan tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($target['id_organisasi_pemilik'] === (int) $organisasi->id_organisasi) {
            return [
                'error'  => 'Anda tidak dapat melaporkan konten milik organisasi sendiri',
                'status' => 403,
            ];
        }

        if (LaporanKonten::cekSudahDilaporkan((int) $organisasi->id_organisasi, $jenisKonten, $idKonten)) {
            return [
                'error'  => 'Anda sudah pernah melaporkan konten ini sebelumnya',
                'status' => 409,
            ];
        }

        $buktiPath = null;
        if ($buktiFile instanceof UploadedFile) {
            $buktiPath = $buktiFile->store('laporan-bukti', 'public');
        }

        try {
            $hasil = LaporanKonten::simpanLaporan([
                'jenis_konten'           => $jenisKonten,
                'id_konten'              => $idKonten,
                'id_organisasi_terlapor' => $target['id_organisasi_pemilik'],
                'id_organisasi_pelapor'  => (int) $organisasi->id_organisasi,
                'id_alasan_pelaporan'    => (int) $data['id_alasan_pelaporan'],
                'keterangan'             => $data['keterangan'],
                'bukti_path'             => $buktiPath,
            ]);
        } catch (\Throwable $e) {
            if ($buktiPath && Storage::disk('public')->exists($buktiPath)) {
                Storage::disk('public')->delete($buktiPath);
            }

            throw $e;
        }

        return [
            'data' => [
                'laporan'        => $hasil['laporan'],
                'detail_laporan' => $hasil['detail'],
            ],
        ];
    }
}
