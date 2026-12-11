<?php

namespace App\Services;

use App\Models\Organisasi;
use App\Models\Pengguna;
use App\Models\Portofolio;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class PortofolioService
{
    /**
     * Dapatkan organisasi aktif milik akun pengguna.
     */
    public function getOrganisasiAktif(Pengguna $pengguna): ?Organisasi
    {
        $organisasi = Organisasi::where('id_akun_organisasi', $pengguna->id_pengguna)->first();

        if (! $organisasi || $organisasi->status_organisasi !== 'aktif') {
            return null;
        }

        return $organisasi;
    }

    /**
     * Tambah data portofolio baru dan kembalikan seluruh daftar portofolio terurut tahun DESC.
     */
    public function tambahPortofolio(Pengguna $pengguna, array $data, ?UploadedFile $dokumentasiFile = null): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);

        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $dokumentasi = $data['dokumentasi'] ?? null;
        if ($dokumentasiFile instanceof UploadedFile) {
            $path = $dokumentasiFile->store('portofolio', 'public');
            $dokumentasi = Storage::disk('public')->url($path);
        }

        $idEvent = isset($data['id_event']) ? (int) $data['id_event'] : null;

        Portofolio::create([
            'id_organisasi' => $organisasi->id_organisasi,
            'id_event'      => $idEvent,
            'judul'         => $data['judul'],
            'tahun'         => (int) $data['tahun'],
            'deskripsi'     => $data['deskripsi'],
            'dokumentasi'   => $dokumentasi,
            'youtube_url'   => $data['youtube_url'] ?? null,
        ]);

        $daftarPortofolio = Portofolio::where('id_organisasi', $organisasi->id_organisasi)
            ->orderBy('tahun', 'desc')
            ->orderBy('id_portofolio', 'desc')
            ->get();

        return [
            'data' => $daftarPortofolio,
        ];
    }

    /**
     * Ambil seluruh daftar portofolio milik organisasi pengguna terurut tahun DESC.
     */
    public function getDaftarPortofolio(Pengguna $pengguna): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);

        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $daftarPortofolio = Portofolio::where('id_organisasi', $organisasi->id_organisasi)
            ->orderBy('tahun', 'desc')
            ->orderBy('id_portofolio', 'desc')
            ->get();

        return [
            'data' => $daftarPortofolio,
        ];
    }

    /**
     * Ambil detail portofolio tertentu milik organisasi pengguna.
     */
    public function getPortofolioById(Pengguna $pengguna, int $idPortofolio): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);

        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $portofolio = Portofolio::where('id_portofolio', $idPortofolio)
            ->where('id_organisasi', $organisasi->id_organisasi)
            ->first();

        if (! $portofolio) {
            return [
                'error'  => 'Portofolio tidak ditemukan',
                'status' => 404,
            ];
        }

        return [
            'data' => $portofolio,
        ];
    }

    /**
     * Perbarui data portofolio dan kembalikan seluruh daftar portofolio terurut tahun DESC.
     */
    public function updatePortofolio(Pengguna $pengguna, int $idPortofolio, array $data, ?UploadedFile $dokumentasiFile = null): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);

        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $portofolio = Portofolio::where('id_portofolio', $idPortofolio)
            ->where('id_organisasi', $organisasi->id_organisasi)
            ->first();

        if (! $portofolio) {
            return [
                'error'  => 'Portofolio tidak ditemukan',
                'status' => 404,
            ];
        }

        // ORMV-1-38: Konten disuspend terkunci dari perubahan oleh pemilik
        if ($portofolio->isTerkunciModerasi()) {
            return [
                'error'  => $portofolio->isDisembunyikan()
                    ? 'Portofolio telah disembunyikan karena pelanggaran dan tidak dapat diubah'
                    : 'Portofolio sedang disuspend dan tidak dapat diubah',
                'status' => 403,
            ];
        }

        $dokumentasi = $data['dokumentasi'] ?? $portofolio->dokumentasi;
        if ($dokumentasiFile instanceof UploadedFile) {
            $path = $dokumentasiFile->store('portofolio', 'public');
            $dokumentasi = Storage::disk('public')->url($path);
        }

        $portofolio->update([
            'judul'       => $data['judul'],
            'tahun'       => (int) $data['tahun'],
            'deskripsi'   => $data['deskripsi'],
            'dokumentasi' => $dokumentasi,
            'youtube_url' => $data['youtube_url'] ?? null,
        ]);

        $daftarPortofolio = Portofolio::where('id_organisasi', $organisasi->id_organisasi)
            ->orderBy('tahun', 'desc')
            ->orderBy('id_portofolio', 'desc')
            ->get();

        return [
            'data' => $daftarPortofolio,
        ];
    }

    /**
     * Hapus data portofolio dan kembalikan seluruh daftar portofolio terurut tahun DESC.
     */
    public function hapusPortofolio(Pengguna $pengguna, int $idPortofolio): array
    {
        $organisasi = $this->getOrganisasiAktif($pengguna);

        if (! $organisasi) {
            return [
                'error'  => 'Akun organisasi belum aktif atau tidak ditemukan',
                'status' => 403,
            ];
        }

        $portofolio = Portofolio::where('id_portofolio', $idPortofolio)
            ->where('id_organisasi', $organisasi->id_organisasi)
            ->first();

        if (! $portofolio) {
            return [
                'error'  => 'Portofolio tidak ditemukan',
                'status' => 404,
            ];
        }

        // ORMV-1-38: Konten disuspend terkunci dari penghapusan oleh pemilik
        if ($portofolio->isTerkunciModerasi()) {
            return [
                'error'  => $portofolio->isDisembunyikan()
                    ? 'Portofolio telah disembunyikan karena pelanggaran dan tidak dapat dihapus'
                    : 'Portofolio sedang disuspend dan tidak dapat dihapus',
                'status' => 403,
            ];
        }

        if ($portofolio->dokumentasi) {
            $parsedPath = parse_url($portofolio->dokumentasi, PHP_URL_PATH);
            $relativeStoragePath = preg_replace('#^/storage/#', '', $parsedPath ?? $portofolio->dokumentasi);
            if ($relativeStoragePath && Storage::disk('public')->exists($relativeStoragePath)) {
                Storage::disk('public')->delete($relativeStoragePath);
            }
        }

        $portofolio->delete();

        $daftarPortofolio = Portofolio::where('id_organisasi', $organisasi->id_organisasi)
            ->orderBy('tahun', 'desc')
            ->orderBy('id_portofolio', 'desc')
            ->get();

        return [
            'data' => $daftarPortofolio,
        ];
    }
}