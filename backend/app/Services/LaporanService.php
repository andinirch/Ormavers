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

    /**
     * ORMV-1-37: Mengambil daftar kasus laporan untuk Administrator.
     */
    public function daftarLaporan(): array
    {
        $items = LaporanKonten::getDaftarLaporan();

        $data = $items->map(function (LaporanKonten $laporan) {
            $judulKonten = $laporan->jenis_konten === LaporanKonten::JENIS_EVENT
                ? ($laporan->event?->judul)
                : ($laporan->portofolio?->judul);

            $kontenTersedia = $laporan->jenis_konten === LaporanKonten::JENIS_EVENT
                ? ($laporan->id_event !== null && $laporan->event !== null)
                : ($laporan->id_portofolio !== null && $laporan->portofolio !== null);

            $statusModerasi = $laporan->jenis_konten === LaporanKonten::JENIS_EVENT
                ? ($laporan->event?->status_moderasi)
                : ($laporan->portofolio?->status_moderasi);

            return [
                'id_laporan'            => $laporan->id_laporan,
                'jenis_konten'          => $laporan->jenis_konten,
                'id_event'              => $laporan->id_event,
                'id_portofolio'         => $laporan->id_portofolio,
                'judul_konten'          => $judulKonten ?? 'Konten telah dihapus',
                'konten_tersedia'       => $kontenTersedia,
                'status_moderasi'       => $kontenTersedia ? ($statusModerasi ?? 'aktif') : null,
                'organisasi_terlapor'   => $laporan->organisasiTerlapor,
                'status_laporan'        => $laporan->status_laporan,
                'status_label'          => $laporan->status_label,
                'jumlah_pelapor'        => (int) ($laporan->jumlah_pelapor ?: $laporan->jumlah_pelapor_tercatat),
                'dibuat_pada'           => $laporan->dibuat_pada,
            ];
        })->values()->all();

        return [
            'empty' => count($data) === 0,
            'items' => $data,
        ];
    }

    /**
     * ORMV-1-37: Mengambil detail kasus laporan beserta konten dan seluruh pelapor.
     */
    public function detailLaporan(int $idLaporan): array
    {
        $laporan = LaporanKonten::getDetailLaporan($idLaporan);

        if (! $laporan) {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        $konten = LaporanKonten::getKonten(
            $laporan->jenis_konten,
            $laporan->id_event,
            $laporan->id_portofolio
        );

        $kontenDihapus = $konten === null;

        return [
            'data' => [
                'laporan'         => $laporan,
                'konten'          => $konten,
                'konten_dihapus'  => $kontenDihapus,
                'pesan_konten'    => $kontenDihapus ? 'Konten telah dihapus' : null,
                'detail_pelapor'  => $laporan->detailLaporan,
            ],
        ];
    }

    /**
     * ORMV-1-38: Data dialog konfirmasi sebelum Administrator menyuspend konten.
     */
    public function konfirmasiSuspend(int $idLaporan): array
    {
        $laporan = LaporanKonten::getDetailLaporan($idLaporan);

        if (! $laporan) {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        $konten = LaporanKonten::getKonten(
            $laporan->jenis_konten,
            $laporan->id_event,
            $laporan->id_portofolio
        );

        if ($konten === null) {
            return [
                'error'  => 'Konten sudah dihapus sehingga tidak dapat disuspend',
                'status' => 404,
            ];
        }

        if (($konten['status_moderasi'] ?? 'aktif') === LaporanKonten::STATUS_DISUSPEND
            || $laporan->status_laporan === LaporanKonten::STATUS_DISUSPEND) {
            return [
                'error'  => 'Konten sudah berstatus disuspend',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'id_laporan'          => $laporan->id_laporan,
                'jenis_konten'        => $laporan->jenis_konten,
                'judul_konten'        => $konten['judul'],
                'status_moderasi'     => $konten['status_moderasi'],
                'status_laporan'      => $laporan->status_laporan,
                'organisasi_terlapor' => $laporan->organisasiTerlapor,
                'pesan_konfirmasi'    => 'Apakah Anda yakin ingin menyuspend konten ini? Konten akan disembunyikan dari pengguna lain serta tidak dapat diubah atau dihapus oleh pemiliknya.',
            ],
        ];
    }

    /**
     * ORMV-1-38: Eksekusi suspend konten yang dilaporkan oleh Administrator.
     */
    public function suspendKonten(int $idLaporan, Pengguna $admin): array
    {
        $hasil = LaporanKonten::suspendKonten($idLaporan, (int) $admin->id_pengguna);

        if ($hasil['status'] === 'not_found') {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'konten_not_found') {
            return [
                'error'  => 'Konten target tidak ditemukan atau sudah dihapus',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'already_suspended') {
            return [
                'error'  => 'Konten sudah berstatus disuspend',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'laporan'    => $hasil['laporan'],
                'konten'     => $hasil['konten'],
                'notifikasi' => $hasil['notifikasi'],
            ],
        ];
    }

    /**
     * ORMV-1-39: Data dialog konfirmasi pelanggaran sebelum konten disembunyikan.
     */
    public function konfirmasiPelanggaran(int $idLaporan): array
    {
        $laporan = LaporanKonten::getDetailLaporan($idLaporan);

        if (! $laporan) {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        $konten = LaporanKonten::getKonten(
            $laporan->jenis_konten,
            $laporan->id_event,
            $laporan->id_portofolio
        );

        if ($konten === null) {
            return [
                'error'  => 'Konten sudah dihapus sehingga tidak dapat ditindak',
                'status' => 404,
            ];
        }

        if (($konten['status_moderasi'] ?? 'aktif') === 'disembunyikan'
            || $laporan->status_laporan === LaporanKonten::STATUS_DITINDAK) {
            return [
                'error'  => 'Pelanggaran pada konten ini sudah dikonfirmasi dan konten telah disembunyikan',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'id_laporan'          => $laporan->id_laporan,
                'jenis_konten'        => $laporan->jenis_konten,
                'judul_konten'        => $konten['judul'],
                'status_moderasi'     => $konten['status_moderasi'],
                'status_laporan'      => $laporan->status_laporan,
                'organisasi_terlapor' => $laporan->organisasiTerlapor,
                'pesan_konfirmasi'    => 'Apakah Anda yakin ingin mengonfirmasi pelanggaran pada konten ini? Konten akan disembunyikan secara permanen dari pengguna lain serta tidak dapat diubah atau dihapus oleh pemiliknya.',
            ],
        ];
    }

    /**
     * ORMV-1-39: Konfirmasi pelanggaran dan sembunyikan konten oleh Administrator.
     */
    public function sembunyikanKonten(int $idLaporan, Pengguna $admin): array
    {
        $hasil = LaporanKonten::sembunyikanKonten($idLaporan, (int) $admin->id_pengguna);

        if ($hasil['status'] === 'not_found') {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'konten_not_found') {
            return [
                'error'  => 'Konten target tidak ditemukan atau sudah dihapus',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'already_hidden') {
            return [
                'error'  => 'Pelanggaran pada konten ini sudah dikonfirmasi dan konten telah disembunyikan',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'laporan'    => $hasil['laporan'],
                'konten'     => $hasil['konten'],
                'notifikasi' => $hasil['notifikasi'],
            ],
        ];
    }

    /**
     * ORMV-1-40: Data dialog konfirmasi sebelum Administrator menolak laporan.
     */
    public function konfirmasiTolak(int $idLaporan): array
    {
        $laporan = LaporanKonten::getDetailLaporan($idLaporan);

        if (! $laporan) {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($laporan->status_laporan === LaporanKonten::STATUS_DITOLAK) {
            return [
                'error'  => 'Laporan ini sudah ditolak sebelumnya',
                'status' => 422,
            ];
        }

        if (! in_array($laporan->status_laporan, [LaporanKonten::STATUS_MENUNGGU, LaporanKonten::STATUS_DISUSPEND], true)) {
            return [
                'error'  => 'Laporan dengan status saat ini tidak dapat ditolak',
                'status' => 422,
            ];
        }

        $konten = LaporanKonten::getKonten(
            $laporan->jenis_konten,
            $laporan->id_event,
            $laporan->id_portofolio
        );

        $sedangDisuspend = $konten !== null && ($konten['status_moderasi'] ?? 'aktif') === LaporanKonten::STATUS_DISUSPEND;

        return [
            'data' => [
                'id_laporan'          => $laporan->id_laporan,
                'jenis_konten'        => $laporan->jenis_konten,
                'judul_konten'        => $konten['judul'] ?? 'Konten telah dihapus',
                'status_moderasi'     => $konten['status_moderasi'] ?? null,
                'status_laporan'      => $laporan->status_laporan,
                'sedang_disuspend'    => $sedangDisuspend,
                'organisasi_terlapor' => $laporan->organisasiTerlapor,
                'pesan_konfirmasi'    => $sedangDisuspend
                    ? 'Apakah Anda yakin ingin menolak laporan ini? Status laporan akan diubah menjadi Ditolak dan konten yang disuspend akan ditampilkan kembali secara normal.'
                    : 'Apakah Anda yakin ingin menolak laporan ini? Status laporan akan diubah menjadi Ditolak dan kasus akan ditutup.',
            ],
        ];
    }

    /**
     * ORMV-1-40: Tolak laporan konten dan pulihkan konten jika sebelumnya disuspend.
     */
    public function tolakLaporan(int $idLaporan, Pengguna $admin, ?string $alasan = null): array
    {
        $hasil = LaporanKonten::tolakLaporan($idLaporan, (int) $admin->id_pengguna, $alasan);

        if ($hasil['status'] === 'not_found') {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'already_rejected') {
            return [
                'error'  => 'Laporan ini sudah ditolak sebelumnya',
                'status' => 422,
            ];
        }

        if ($hasil['status'] === 'invalid_status') {
            return [
                'error'  => 'Laporan dengan status saat ini tidak dapat ditolak',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'laporan'           => $hasil['laporan'],
                'konten'            => $hasil['konten'],
                'konten_dipulihkan' => $hasil['konten_dipulihkan'],
                'alasan'            => $hasil['alasan'],
            ],
        ];
    }

    /**
     * ORMV-1-41: Periksa status konten dan ambil data dialog konfirmasi hapus konten.
     */
    public function konfirmasiHapus(int $idLaporan): array
    {
        $laporan = LaporanKonten::getDetailLaporan($idLaporan);

        if (! $laporan) {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        $statusKonten = LaporanKonten::getStatusKonten(
            $laporan->jenis_konten,
            $laporan->id_event,
            $laporan->id_portofolio
        );

        if ($statusKonten === null) {
            return [
                'error'  => 'Konten tidak ditemukan atau sudah dihapus',
                'status' => 404,
            ];
        }

        if (! in_array($statusKonten, ['disuspend', 'disembunyikan'], true)) {
            return [
                'error'  => 'Konten tidak dapat dihapus',
                'status' => 422,
            ];
        }

        $konten = LaporanKonten::getKonten(
            $laporan->jenis_konten,
            $laporan->id_event,
            $laporan->id_portofolio
        );

        return [
            'data' => [
                'id_laporan'          => $laporan->id_laporan,
                'jenis_konten'        => $laporan->jenis_konten,
                'judul_konten'        => $konten['judul'] ?? null,
                'status_moderasi'     => $statusKonten,
                'status_laporan'      => $laporan->status_laporan,
                'organisasi_terlapor' => $laporan->organisasiTerlapor,
                'pesan_konfirmasi'    => 'Apakah Anda yakin ingin menghapus konten ini secara permanen? Tindakan ini tidak dapat dibatalkan.',
            ],
        ];
    }

    /**
     * ORMV-1-41: Hapus konten yang disuspend atau disembunyikan secara permanen oleh Administrator.
     */
    public function hapusKonten(int $idLaporan, Pengguna $admin): array
    {
        $hasil = LaporanKonten::hapusKonten($idLaporan, (int) $admin->id_pengguna);

        if ($hasil['status'] === 'not_found') {
            return [
                'error'  => 'Laporan konten tidak ditemukan',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'konten_not_found') {
            return [
                'error'  => 'Konten tidak ditemukan atau sudah dihapus',
                'status' => 404,
            ];
        }

        if ($hasil['status'] === 'cannot_delete') {
            return [
                'error'  => 'Konten tidak dapat dihapus',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'laporan'    => $hasil['laporan'],
                'konten'     => $hasil['konten'],
                'notifikasi' => $hasil['notifikasi'],
            ],
            'poster_paths' => $hasil['poster_paths'] ?? [],
        ];
    }
}