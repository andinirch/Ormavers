<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;

class SanksiAkun extends Model
{
    use HasFactory;

    protected $table = 'sanksi_akun';
    protected $primaryKey = 'id_sanksi';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    public const TINGKAT_RENDAH = 'rendah';
    public const TINGKAT_SEDANG = 'sedang';
    public const TINGKAT_TINGGI = 'tinggi';

    public const BENTUK_PEMBINAAN = 'pembinaan';
    public const BENTUK_PEMBATASAN_FITUR = 'pembatasan_fitur';
    public const BENTUK_PENANGGUHAN = 'penangguhan';
    public const BENTUK_PENONAKTIFAN = 'penonaktifan';

    public const STATUS_AKTIF = 'aktif';
    public const STATUS_DICABUT = 'dicabut';
    public const STATUS_SELESAI = 'selesai';

    protected $fillable = [
        'id_organisasi',
        'id_laporan',
        'diberikan_oleh',
        'dicabut_oleh',
        'tingkat_sanksi',
        'bentuk_sanksi',
        'fitur_dibatasi',
        'jangka_waktu',
        'berlaku_sampai',
        'keterangan',
        'status_sanksi',
        'dicabut_pada',
    ];

    protected function casts(): array
    {
        return [
            'id_organisasi'  => 'integer',
            'id_laporan'     => 'integer',
            'diberikan_oleh' => 'integer',
            'dicabut_oleh'   => 'integer',
            'jangka_waktu'   => 'integer',
            'berlaku_sampai' => 'datetime',
            'dicabut_pada'   => 'datetime',
        ];
    }

    public function organisasi(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function laporan(): BelongsTo
    {
        return $this->belongsTo(LaporanKonten::class, 'id_laporan', 'id_laporan');
    }

    public function pemberi(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'diberikan_oleh', 'id_pengguna');
    }

    /**
     * ORMV-1-42: Ambil data organisasi pemilik, jumlah pelapor, dan riwayat pelanggaran organisasi.
     */
    public static function getDataSanksi(int $idLaporan): ?array
    {
        $laporan = LaporanKonten::query()
            ->with([
                'organisasiTerlapor:id_organisasi,id_akun_organisasi,nama_organisasi,jenis_organisasi,status_organisasi',
                'organisasiTerlapor.akunOrganisasi:id_pengguna,nama,email,status_akun,wajib_pernyataan',
            ])
            ->withCount('detailLaporan as jumlah_pelapor_tercatat')
            ->where('id_laporan', $idLaporan)
            ->first();

        if (! $laporan) {
            return null;
        }

        $jumlahPelapor = max(
            (int) $laporan->jumlah_pelapor_tercatat,
            (int) $laporan->jumlah_pelapor
        );

        $riwayatPelanggaran = RiwayatPelanggaran::query()
            ->select('id_riwayat', 'jenis', 'tingkat', 'keterangan', 'dicatat_pada')
            ->where('id_organisasi', $laporan->id_organisasi_terlapor)
            ->orderByDesc('dicatat_pada')
            ->orderByDesc('id_riwayat')
            ->get();

        return [
            'laporan'             => $laporan,
            'id_organisasi'       => (int) $laporan->id_organisasi_terlapor,
            'organisasi'          => $laporan->organisasiTerlapor,
            'jumlah_pelapor'      => $jumlahPelapor,
            'riwayat_pelanggaran' => $riwayatPelanggaran,
        ];
    }

    /**
     * ORMV-1-42: Ambil nilai ambang batas pelapor dari tabel pengaturan.
     */
    public static function getAmbangBatas(): int
    {
        $nilai = DB::table('pengaturan')
            ->where('nama_pengaturan', 'ambang_batas_pelapor')
            ->value('nilai');

        if ($nilai === null || ! is_numeric($nilai)) {
            return 3;
        }

        return max(1, (int) $nilai);
    }

    /**
     * ORMV-1-42: Simpan sanksi akun, terapkan efek pada akun/fitur, catat riwayat, notifikasi, dan log aktivitas dalam satu transaksi.
     */
    public static function simpanSanksi(
        int $idOrganisasi,
        int $idLaporan,
        string $tingkat,
        string $bentuk,
        ?string $fitur,
        ?int $jangkaWaktu,
        int $idPenggunaAdmin,
        ?string $keterangan = null
    ): array {
        return DB::transaction(function () use (
            $idOrganisasi,
            $idLaporan,
            $tingkat,
            $bentuk,
            $fitur,
            $jangkaWaktu,
            $idPenggunaAdmin,
            $keterangan
        ) {
            $organisasi = Organisasi::where('id_organisasi', $idOrganisasi)
                ->lockForUpdate()
                ->first();

            if (! $organisasi) {
                return ['status' => 'organisasi_not_found'];
            }

            $akunOrganisasi = Pengguna::where('id_pengguna', $organisasi->id_akun_organisasi)
                ->lockForUpdate()
                ->first();

            if (! $akunOrganisasi) {
                return ['status' => 'akun_not_found'];
            }

            $now = now();
            $berlakuSampai = ($tingkat === self::TINGKAT_SEDANG && $jangkaWaktu)
                ? $now->copy()->addDays($jangkaWaktu)
                : null;

            $keteranganFinal = trim((string) $keterangan);
            if ($keteranganFinal === '') {
                $keteranganFinal = match ($tingkat) {
                    self::TINGKAT_RENDAH => 'Sanksi pembinaan: akun wajib mencentang pernyataan kepatuhan pada login berikutnya.',
                    self::TINGKAT_SEDANG => "Sanksi pembatasan fitur ({$fitur}) selama {$jangkaWaktu} hari.",
                    self::TINGKAT_TINGGI => $bentuk === self::BENTUK_PENANGGUHAN
                        ? 'Sanksi tingkat tinggi: akun organisasi ditangguhkan sementara.'
                        : 'Sanksi tingkat tinggi: akun organisasi dinonaktifkan.',
                    default              => "Sanksi tingkat {$tingkat} ({$bentuk}).",
                };
            }

            // 1. Simpan data sanksi akun
            $sanksi = self::create([
                'id_organisasi'  => $idOrganisasi,
                'id_laporan'     => $idLaporan,
                'diberikan_oleh' => $idPenggunaAdmin,
                'tingkat_sanksi' => $tingkat,
                'bentuk_sanksi'  => $bentuk,
                'fitur_dibatasi' => $tingkat === self::TINGKAT_SEDANG ? $fitur : null,
                'jangka_waktu'   => $tingkat === self::TINGKAT_SEDANG ? $jangkaWaktu : null,
                'berlaku_sampai' => $berlakuSampai,
                'keterangan'     => $keteranganFinal,
                'status_sanksi'  => self::STATUS_AKTIF,
            ]);

            // 2. INSERT INTO riwayat_pelanggaran
            $riwayat = RiwayatPelanggaran::create([
                'id_organisasi'     => $idOrganisasi,
                'id_sanksi'         => $sanksi->id_sanksi,
                'id_laporan'        => $idLaporan,
                'id_pengguna_admin' => $idPenggunaAdmin,
                'jenis'             => $bentuk,
                'tingkat'           => $tingkat,
                'keterangan'        => $keteranganFinal,
                'dicatat_pada'      => $now,
            ]);

            // 3. Terapkan efek sesuai tingkat & bentuk sanksi
            $pembatasanFitur = null;
            if ($tingkat === self::TINGKAT_RENDAH) {
                $akunOrganisasi->update([
                    'wajib_pernyataan' => true,
                ]);
            } elseif ($tingkat === self::TINGKAT_SEDANG) {
                $pembatasanFitur = PembatasanFitur::create([
                    'id_organisasi'  => $idOrganisasi,
                    'id_riwayat'     => $riwayat->id_riwayat,
                    'id_sanksi'      => $sanksi->id_sanksi,
                    'fitur'          => $fitur,
                    'jangka_waktu'   => $jangkaWaktu,
                    'berlaku_sampai' => $berlakuSampai,
                    'aktif'          => true,
                ]);
            } elseif ($tingkat === self::TINGKAT_TINGGI) {
                $statusBaru = $bentuk === self::BENTUK_PENANGGUHAN
                    ? 'ditangguhkan'
                    : 'dinonaktifkan';

                $akunOrganisasi->update([
                    'status_akun' => $statusBaru,
                ]);
            }

            // 4. INSERT INTO notifikasi
            $notifikasi = Notifikasi::create([
                'id_organisasi' => $idOrganisasi,
                'jenis'         => 'moderasi',
                'pesan'         => 'Akun dikenai sanksi',
                'sudah_baca'    => false,
            ]);

            // 5. INSERT INTO log_aktivitas
            $logAktivitas = LogAktivitas::create([
                'id_pengguna'     => $idPenggunaAdmin,
                'jenis_aktivitas' => 'moderasi',
                'keterangan'      => 'Beri sanksi akun',
                'waktu_aktivitas' => $now,
            ]);

            $riwayatTerbaru = RiwayatPelanggaran::query()
                ->select('id_riwayat', 'jenis', 'tingkat', 'keterangan', 'dicatat_pada')
                ->where('id_organisasi', $idOrganisasi)
                ->orderByDesc('dicatat_pada')
                ->orderByDesc('id_riwayat')
                ->get();

            return [
                'status'              => 'ok',
                'sanksi'              => $sanksi->fresh(),
                'riwayat'             => $riwayat,
                'riwayat_pelanggaran' => $riwayatTerbaru,
                'pembatasan_fitur'    => $pembatasanFitur,
                'akun_organisasi'     => $akunOrganisasi->fresh(['id_pengguna', 'nama', 'email', 'status_akun', 'wajib_pernyataan']),
                'notifikasi'          => $notifikasi,
                'log_aktivitas'       => $logAktivitas,
            ];
        });
    }
}