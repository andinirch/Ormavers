<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class DashboardModel
{
    /**
     * ORMV-1-44 (a): Ringkasan dashboard untuk Super Admin.
     * - Jumlah organisasi aktif per jenis (BEM, HMJ, UKM)
     * - Jumlah akun Administrator per status_akun
     * - 5 aktivitas terbaru dari log_aktivitas
     */
    public static function getRingkasanSuperAdmin(): array
    {
        $organisasiRaw = Organisasi::query()
            ->select('jenis_organisasi', DB::raw('COUNT(*) as jumlah'))
            ->where('status_organisasi', 'aktif')
            ->groupBy('jenis_organisasi')
            ->pluck('jumlah', 'jenis_organisasi')
            ->mapWithKeys(fn ($jumlah, $jenis) => [strtoupper((string) $jenis) => (int) $jumlah]);

        $jumlahOrganisasiPerJenis = [
            'BEM'   => (int) ($organisasiRaw['BEM'] ?? 0),
            'HMJ'   => (int) ($organisasiRaw['HMJ'] ?? 0),
            'UKM'   => (int) ($organisasiRaw['UKM'] ?? 0),
            'total' => (int) $organisasiRaw->sum(),
        ];

        $adminRaw = Pengguna::query()
            ->select('status_akun', DB::raw('COUNT(*) as jumlah'))
            ->where('peran', 'administrator')
            ->groupBy('status_akun')
            ->pluck('jumlah', 'status_akun');

        $akunAdministrator = [
            'aktif'         => (int) ($adminRaw['aktif'] ?? 0),
            'ditangguhkan'  => (int) ($adminRaw['ditangguhkan'] ?? 0),
            'dinonaktifkan' => (int) ($adminRaw['dinonaktifkan'] ?? 0),
            'total'         => (int) $adminRaw->sum(),
        ];

        $aktivitasTerbaru = LogAktivitas::query()
            ->leftJoin('pengguna', 'pengguna.id_pengguna', '=', 'log_aktivitas.id_pengguna')
            ->select(
                'log_aktivitas.id_log',
                'log_aktivitas.id_pengguna',
                'pengguna.nama as nama_pengguna',
                'pengguna.peran as peran_pengguna',
                'log_aktivitas.jenis_aktivitas',
                'log_aktivitas.keterangan',
                'log_aktivitas.waktu_aktivitas'
            )
            ->orderByDesc('log_aktivitas.waktu_aktivitas')
            ->orderByDesc('log_aktivitas.id_log')
            ->limit(5)
            ->get();

        return [
            'jumlah_organisasi_per_jenis' => $jumlahOrganisasiPerJenis,
            'akun_administrator'          => $akunAdministrator,
            'aktivitas_terbaru'           => $aktivitasTerbaru,
            'belum_ada_aktivitas'         => $aktivitasTerbaru->isEmpty(),
        ];
    }

    /**
     * ORMV-1-44 (b): Ringkasan dashboard untuk Administrator.
     * - Jumlah pendaftaran BEM yang menunggu verifikasi
     * - Jumlah laporan per status
     * - Jumlah akun organisasi yang dikenai sanksi
     * - 5 laporan berstatus menunggu terbaru
     * - 5 pendaftaran BEM berstatus menunggu terbaru
     */
    public static function getRingkasanAdministrator(): array
    {
        $pendaftaranBemMenungguCount = PendaftaranOrganisasi::query()
            ->join('organisasi', 'organisasi.id_organisasi', '=', 'pendaftaran_organisasi.id_organisasi')
            ->where('organisasi.jenis_organisasi', 'BEM')
            ->where('pendaftaran_organisasi.status_pendaftaran', 'menunggu')
            ->count();

        $laporanRaw = LaporanKonten::query()
            ->select('status_laporan', DB::raw('COUNT(*) as jumlah'))
            ->groupBy('status_laporan')
            ->pluck('jumlah', 'status_laporan');

        $laporanPerStatus = [
            'menunggu'  => (int) ($laporanRaw[LaporanKonten::STATUS_MENUNGGU] ?? 0),
            'disuspend' => (int) ($laporanRaw[LaporanKonten::STATUS_DISUSPEND] ?? 0),
            'ditindak'  => (int) ($laporanRaw[LaporanKonten::STATUS_DITINDAK] ?? 0),
            'ditolak'   => (int) ($laporanRaw[LaporanKonten::STATUS_DITOLAK] ?? 0),
            'total'     => (int) $laporanRaw->sum(),
        ];

        $jumlahAkunDikenaiSanksi = Organisasi::query()
            ->join('pengguna', 'pengguna.id_pengguna', '=', 'organisasi.id_akun_organisasi')
            ->where(function (Builder $query) {
                $query->whereIn('pengguna.status_akun', ['ditangguhkan', 'dinonaktifkan'])
                    ->orWhereExists(function ($subQuery) {
                        $subQuery->select(DB::raw(1))
                            ->from('pembatasan_fitur')
                            ->whereColumn('pembatasan_fitur.id_organisasi', 'organisasi.id_organisasi')
                            ->where('pembatasan_fitur.aktif', true);
                    });
            })
            ->distinct('organisasi.id_organisasi')
            ->count('organisasi.id_organisasi');

        $limaLaporanMenunggu = LaporanKonten::query()
            ->with([
                'organisasiTerlapor:id_organisasi,nama_organisasi,jenis_organisasi',
                'event:id,judul,status_moderasi',
                'portofolio:id_portofolio,judul,status_moderasi',
            ])
            ->withCount('detailLaporan as jumlah_pelapor_tercatat')
            ->where('status_laporan', LaporanKonten::STATUS_MENUNGGU)
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id_laporan')
            ->limit(5)
            ->get()
            ->map(function (LaporanKonten $laporan) {
                $judulKonten = $laporan->jenis_konten === LaporanKonten::JENIS_EVENT
                    ? ($laporan->event?->judul ?? 'Konten telah dihapus')
                    : ($laporan->portofolio?->judul ?? 'Konten telah dihapus');

                return [
                    'id_laporan'          => $laporan->id_laporan,
                    'jenis_konten'        => $laporan->jenis_konten,
                    'judul_konten'        => $judulKonten,
                    'organisasi_terlapor' => $laporan->organisasiTerlapor,
                    'status_laporan'      => $laporan->status_laporan,
                    'jumlah_pelapor'      => max((int) $laporan->jumlah_pelapor_tercatat, (int) $laporan->jumlah_pelapor),
                    'dibuat_pada'         => $laporan->dibuat_pada,
                ];
            })
            ->values();

        $limaPendaftaranBemMenunggu = PendaftaranOrganisasi::query()
            ->join('organisasi', 'organisasi.id_organisasi', '=', 'pendaftaran_organisasi.id_organisasi')
            ->leftJoin('universitas', 'universitas.id_universitas', '=', 'organisasi.id_universitas')
            ->select(
                'pendaftaran_organisasi.*',
                'organisasi.nama_organisasi',
                'organisasi.jenis_organisasi',
                'universitas.nama_universitas'
            )
            ->where('organisasi.jenis_organisasi', 'BEM')
            ->where('pendaftaran_organisasi.status_pendaftaran', 'menunggu')
            ->orderByDesc('pendaftaran_organisasi.dibuat_pada')
            ->orderByDesc('pendaftaran_organisasi.id_pendaftaran_organisasi')
            ->limit(5)
            ->get();

        return [
            'pendaftaran_bem_menunggu'      => $pendaftaranBemMenungguCount,
            'laporan_per_status'            => $laporanPerStatus,
            'akun_dikenai_sanksi'           => (int) $jumlahAkunDikenaiSanksi,
            'lima_laporan_menunggu'         => $limaLaporanMenunggu,
            'lima_pendaftaran_bem_menunggu' => $limaPendaftaranBemMenunggu,
            'belum_ada_laporan'             => $limaLaporanMenunggu->isEmpty(),
            'belum_ada_pendaftaran_bem'     => $limaPendaftaranBemMenunggu->isEmpty(),
        ];
    }

    /**
     * ORMV-1-44 (c): Data dashboard untuk Akun Organisasi BEM.
     * - Organisasi saya
     * - 5 event terbaru sesuai aturan visibilitas Jelajah Event
     * - Jumlah dan daftar HMJ/UKM aktif di universitas yang sama
     * - Jumlah event yang dibuat oleh organisasi BEM ini
     */
    public static function getDashboardBEM(int $idOrganisasi): ?array
    {
        $organisasi = Organisasi::query()
            ->with('universitas:id_universitas,nama_universitas')
            ->select('id_organisasi', 'id_universitas', 'nama_organisasi', 'jenis_organisasi', 'logo', 'status_organisasi')
            ->where('id_organisasi', $idOrganisasi)
            ->first();

        if (! $organisasi) {
            return null;
        }

        $eventTerbaru = self::getEventTerbaruUntukOrganisasi(
            (int) $organisasi->id_organisasi,
            $organisasi->id_universitas ? (int) $organisasi->id_universitas : null
        );

        $daftarHmjUkm = Organisasi::query()
            ->select('id_organisasi', 'nama_organisasi', 'jenis_organisasi', 'logo', 'status_organisasi')
            ->where('id_universitas', $organisasi->id_universitas)
            ->whereIn('jenis_organisasi', ['HMJ', 'UKM'])
            ->where('status_organisasi', 'aktif')
            ->orderBy('nama_organisasi')
            ->get();

        $jumlahEventDibuat = Event::query()
            ->where('id_organisasi', $organisasi->id_organisasi)
            ->count();

        $ringkasanAnggota = self::getRingkasanAnggotaOrganisasi((int) $organisasi->id_organisasi);

        return [
            'organisasi_saya'         => $organisasi,
            'event_terbaru'           => $eventTerbaru,
            'jumlah_hmj_ukm'          => $daftarHmjUkm->count(),
            'daftar_hmj_ukm'          => $daftarHmjUkm,
            'jumlah_event_dibuat'     => $jumlahEventDibuat,
            'jumlah_anggota'          => $ringkasanAnggota['jumlah_anggota'],
            'jumlah_anggota_menunggu' => $ringkasanAnggota['jumlah_anggota_menunggu'],
            'belum_ada_event'         => $eventTerbaru->isEmpty(),
            'belum_ada_hmj_ukm'       => $daftarHmjUkm->isEmpty(),
        ];
    }

    /**
     * ORMV-1-44 (d): Data dashboard untuk Akun Organisasi HMJ/UKM.
     * - Organisasi saya
     * - 5 event terbaru sesuai aturan visibilitas Jelajah Event
     * - Jumlah event yang dibuat (total, mendatang, selesai)
     * - Jumlah dan 3 ajakan atau undangan terbaru yang menunggu jawaban
     */
    public static function getDashboardHmjUkm(int $idOrganisasi): ?array
    {
        $organisasi = Organisasi::query()
            ->with('universitas:id_universitas,nama_universitas')
            ->select('id_organisasi', 'id_universitas', 'nama_organisasi', 'jenis_organisasi', 'logo', 'status_organisasi')
            ->where('id_organisasi', $idOrganisasi)
            ->first();

        if (! $organisasi) {
            return null;
        }

        $eventTerbaru = self::getEventTerbaruUntukOrganisasi(
            (int) $organisasi->id_organisasi,
            $organisasi->id_universitas ? (int) $organisasi->id_universitas : null
        );

        $now = now();
        $totalEvent = Event::query()
            ->where('id_organisasi', $organisasi->id_organisasi)
            ->count();

        $eventSelesai = Event::query()
            ->where('id_organisasi', $organisasi->id_organisasi)
            ->where(function (Builder $query) use ($now) {
                $query->where('status_event', 'selesai')
                    ->orWhere(function (Builder $sub) use ($now) {
                        $sub->whereNotNull('tanggal_event')
                            ->where('tanggal_event', '<', $now);
                    });
            })
            ->count();

        $eventMendatang = max(0, $totalEvent - $eventSelesai);

        $ajakanMenungguBase = Ajakan::query()
            ->where('ajakan.id_organisasi_tujuan', $organisasi->id_organisasi)
            ->where('ajakan.status', 'menunggu');

        $jumlahAjakanMenunggu = (clone $ajakanMenungguBase)->count();

        $ajakanTerbaruMenunggu = (clone $ajakanMenungguBase)
            ->join('event', 'event.id', '=', 'ajakan.id_event')
            ->join('organisasi as pengirim', 'pengirim.id_organisasi', '=', 'ajakan.id_organisasi_pengirim')
            ->select(
                'ajakan.id_ajakan',
                'ajakan.id_event',
                'event.judul as judul_event',
                'event.tanggal_event',
                'ajakan.id_organisasi_pengirim',
                'pengirim.nama_organisasi as nama_organisasi_pengirim',
                'pengirim.jenis_organisasi as jenis_organisasi_pengirim',
                'ajakan.jenis',
                'ajakan.status',
                'ajakan.dibuat_pada'
            )
            ->orderByDesc('ajakan.dibuat_pada')
            ->orderByDesc('ajakan.id_ajakan')
            ->limit(3)
            ->get();

        $ringkasanAnggota = self::getRingkasanAnggotaOrganisasi((int) $organisasi->id_organisasi);

        return [
            'organisasi_saya' => $organisasi,
            'event_terbaru'   => $eventTerbaru,
            'jumlah_event_dibuat' => [
                'total'     => $totalEvent,
                'mendatang' => $eventMendatang,
                'selesai'   => $eventSelesai,
            ],
            'jumlah_anggota'          => $ringkasanAnggota['jumlah_anggota'],
            'jumlah_anggota_menunggu' => $ringkasanAnggota['jumlah_anggota_menunggu'],
            'jumlah_ajakan_menunggu'  => $jumlahAjakanMenunggu,
            'ajakan_terbaru_menunggu' => $ajakanTerbaruMenunggu,
            'belum_ada_event'         => $eventTerbaru->isEmpty(),
            'belum_ada_ajakan'        => $ajakanTerbaruMenunggu->isEmpty(),
        ];
    }

    /**
     * ORMV-1-44 (e): Data dashboard untuk Anggota.
     * - Organisasi saya (keanggotaan yang sudah disetujui)
     * - 5 event terbaru sesuai aturan visibilitas Jelajah Event
     */
    public static function getDashboardAnggota(int $idPengguna): array
    {
        $organisasiSaya = Keanggotaan::query()
            ->join('organisasi', 'organisasi.id_organisasi', '=', 'keanggotaan.id_organisasi')
            ->leftJoin('universitas', 'universitas.id_universitas', '=', 'organisasi.id_universitas')
            ->select(
                'organisasi.id_organisasi',
                'organisasi.id_universitas',
                'organisasi.nama_organisasi',
                'organisasi.jenis_organisasi',
                'organisasi.logo',
                'universitas.nama_universitas',
                'keanggotaan.peran_anggota',
                'keanggotaan.status_keanggotaan'
            )
            ->where('keanggotaan.id_pengguna', $idPengguna)
            ->where('keanggotaan.status_keanggotaan', 'disetujui')
            ->orderBy('organisasi.nama_organisasi')
            ->get();

        $orgIds = $organisasiSaya->pluck('id_organisasi')->map(fn ($id) => (int) $id)->unique()->values()->all();
        $univIds = $organisasiSaya->pluck('id_universitas')->filter()->map(fn ($id) => (int) $id)->unique()->values()->all();

        $eventTerbaru = self::getEventTerbaruUntukAnggota($orgIds, $univIds);

        return [
            'organisasi_saya'      => $organisasiSaya,
            'event_terbaru'        => $eventTerbaru,
            'belum_ada_organisasi' => $organisasiSaya->isEmpty(),
            'belum_ada_event'      => $eventTerbaru->isEmpty(),
        ];
    }

    /**
     * Aturan visibilitas Jelajah Event untuk Akun Organisasi (jangkauan, kolaborasi, & undangan diterima).
     */
    protected static function getEventTerbaruUntukOrganisasi(int $idOrganisasi, ?int $idUniversitas)
    {
        return Event::query()
            ->join('organisasi', 'organisasi.id_organisasi', '=', 'event.id_organisasi')
            ->select(
                'event.id',
                'event.id as id_event',
                'event.id_organisasi',
                'organisasi.nama_organisasi',
                'organisasi.jenis_organisasi',
                'event.judul',
                'event.tanggal_event',
                'event.jangkauan',
                'event.status_event',
                'event.status_moderasi',
                'event.dibuat_pada'
            )
            ->where('event.status_moderasi', 'aktif')
            ->where(function (Builder $query) use ($idOrganisasi, $idUniversitas) {
                $query->where('event.id_organisasi', $idOrganisasi)
                    ->orWhere('event.jangkauan', 'multi_universitas');

                if ($idUniversitas !== null) {
                    $query->orWhere(function (Builder $sub) use ($idUniversitas) {
                        $sub->where('event.jangkauan', 'satu_universitas')
                            ->where('organisasi.id_universitas', $idUniversitas);
                    });
                }

                $query->orWhereExists(function ($sub) use ($idOrganisasi) {
                    $sub->select(DB::raw(1))
                        ->from('ajakan')
                        ->whereColumn('ajakan.id_event', 'event.id')
                        ->where('ajakan.status', 'diterima')
                        ->where(function ($q) use ($idOrganisasi) {
                            $q->where('ajakan.id_organisasi_tujuan', $idOrganisasi)
                                ->orWhere('ajakan.id_organisasi_pengirim', $idOrganisasi);
                        });
                });
            })
            ->orderByDesc('event.dibuat_pada')
            ->orderByDesc('event.id')
            ->limit(5)
            ->get();
    }

    /**
     * Aturan visibilitas Jelajah Event untuk Anggota (jangkauan, kolaborasi, & undangan diterima).
     */
    protected static function getEventTerbaruUntukAnggota(array $orgIds, array $univIds)
    {
        return Event::query()
            ->join('organisasi', 'organisasi.id_organisasi', '=', 'event.id_organisasi')
            ->select(
                'event.id',
                'event.id as id_event',
                'event.id_organisasi',
                'organisasi.nama_organisasi',
                'organisasi.jenis_organisasi',
                'event.judul',
                'event.tanggal_event',
                'event.jangkauan',
                'event.status_event',
                'event.status_moderasi',
                'event.dibuat_pada'
            )
            ->where('event.status_moderasi', 'aktif')
            ->where(function (Builder $query) use ($orgIds, $univIds) {
                $query->where('event.jangkauan', 'multi_universitas');

                if (! empty($univIds)) {
                    $query->orWhere(function (Builder $sub) use ($univIds) {
                        $sub->where('event.jangkauan', 'satu_universitas')
                            ->whereIn('organisasi.id_universitas', $univIds);
                    });
                }

                if (! empty($orgIds)) {
                    $query->orWhereIn('event.id_organisasi', $orgIds)
                        ->orWhereExists(function ($sub) use ($orgIds) {
                            $sub->select(DB::raw(1))
                                ->from('ajakan')
                                ->whereColumn('ajakan.id_event', 'event.id')
                                ->where('ajakan.status', 'diterima')
                                ->where(function ($q) use ($orgIds) {
                                    $q->whereIn('ajakan.id_organisasi_tujuan', $orgIds)
                                        ->orWhereIn('ajakan.id_organisasi_pengirim', $orgIds);
                                });
                        });
                }
            })
            ->orderByDesc('event.dibuat_pada')
            ->orderByDesc('event.id')
            ->limit(5)
            ->get();
    }

    /**
     * Hitung jumlah anggota aktif (disetujui) dan menunggu persetujuan milik organisasi.
     */
    protected static function getRingkasanAnggotaOrganisasi(int $idOrganisasi): array
    {
        $statusCounts = Keanggotaan::query()
            ->select('status_keanggotaan', DB::raw('COUNT(*) as jumlah'))
            ->where('id_organisasi', $idOrganisasi)
            ->whereIn('status_keanggotaan', ['disetujui', 'menunggu'])
            ->groupBy('status_keanggotaan')
            ->pluck('jumlah', 'status_keanggotaan');

        return [
            'jumlah_anggota'          => (int) ($statusCounts['disetujui'] ?? 0),
            'jumlah_anggota_menunggu' => (int) ($statusCounts['menunggu'] ?? 0),
        ];
    }
}