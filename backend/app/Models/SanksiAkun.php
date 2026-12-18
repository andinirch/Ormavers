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

    public const AKSI_AKTIFKAN_AKUN = 'aktifkan_akun';
    public const AKSI_CABUT_PEMBATASAN = 'cabut_pembatasan';

    public const FITUR_KOLABORASI_UNDANGAN = 'kolaborasi_undangan';
    public const FITUR_POST_KONTEN_EVENT = 'post_konten_event';
    public const FITUR_UPLOAD_PORTOFOLIO = 'upload_portofolio';

    public const DAFTAR_FITUR_DIBATASI = [
        self::FITUR_KOLABORASI_UNDANGAN => 'Tidak bisa kolaborasi dan undangan',
        self::FITUR_POST_KONTEN_EVENT   => 'Tidak bisa post konten/event',
        self::FITUR_UPLOAD_PORTOFOLIO   => 'Tidak bisa upload portofolio',
    ];

    public const MIN_JANGKA_WAKTU_PEMBATASAN = 1;
    public const MAKS_JANGKA_WAKTU_PEMBATASAN = 7;
    public const DURASI_PENANGGUHAN_HARI = 7;

    public static function labelFitur(string $fitur): string
    {
        return self::DAFTAR_FITUR_DIBATASI[$fitur] ?? $fitur;
    }

    public static function opsiFiturDibatasi(): array
    {
        $opsi = [];
        foreach (self::DAFTAR_FITUR_DIBATASI as $kode => $label) {
            $opsi[] = [
                'kode'  => $kode,
                'label' => $label,
            ];
        }

        return $opsi;
    }

    /**
     * Selesaikan sanksi penangguhan sementara yang sudah melewati berlaku_sampai.
     */
    public static function selesaikanPenangguhanKedaluwarsa(?int $idOrganisasi = null): void
    {
        $query = self::query()
            ->where('tingkat_sanksi', self::TINGKAT_TINGGI)
            ->where('bentuk_sanksi', self::BENTUK_PENANGGUHAN)
            ->where('status_sanksi', self::STATUS_AKTIF)
            ->whereNotNull('berlaku_sampai')
            ->where('berlaku_sampai', '<=', now());

        if ($idOrganisasi !== null) {
            $query->where('id_organisasi', $idOrganisasi);
        }

        $sanksiList = $query->get(['id_sanksi', 'id_organisasi']);

        if ($sanksiList->isEmpty()) {
            return;
        }

        DB::transaction(function () use ($sanksiList) {
            $idsSanksi = $sanksiList->pluck('id_sanksi')->all();
            $idsOrg = $sanksiList->pluck('id_organisasi')->unique()->values()->all();

            self::whereIn('id_sanksi', $idsSanksi)
                ->where('status_sanksi', self::STATUS_AKTIF)
                ->update(['status_sanksi' => self::STATUS_SELESAI]);

            foreach ($idsOrg as $idOrg) {
                $masihAdaSanksiTinggi = self::query()
                    ->where('id_organisasi', $idOrg)
                    ->where('tingkat_sanksi', self::TINGKAT_TINGGI)
                    ->where('status_sanksi', self::STATUS_AKTIF)
                    ->exists();

                if ($masihAdaSanksiTinggi) {
                    continue;
                }

                $idAkun = Organisasi::where('id_organisasi', $idOrg)->value('id_akun_organisasi');
                if ($idAkun) {
                    Pengguna::where('id_pengguna', $idAkun)
                        ->where('status_akun', 'ditangguhkan')
                        ->update([
                            'status_akun'      => 'aktif',
                            'wajib_pernyataan' => true,
                        ]);
                }
            }
        });
    }

    /**
     * Periksa apakah penangguhan sementara pengguna masih berlaku; pulihkan otomatis jika sudah kedaluwarsa.
     */
    public static function cekAtauSelesaikanPenangguhan(Pengguna $pengguna): ?self
    {
        if ($pengguna->status_akun !== 'ditangguhkan') {
            return null;
        }

        $idOrganisasi = Organisasi::where('id_akun_organisasi', $pengguna->id_pengguna)->value('id_organisasi');
        if ($idOrganisasi) {
            self::selesaikanPenangguhanKedaluwarsa((int) $idOrganisasi);
            $pengguna->refresh();
        }

        if ($pengguna->status_akun !== 'ditangguhkan' || ! $idOrganisasi) {
            return null;
        }

        return self::query()
            ->where('id_organisasi', (int) $idOrganisasi)
            ->where('tingkat_sanksi', self::TINGKAT_TINGGI)
            ->where('bentuk_sanksi', self::BENTUK_PENANGGUHAN)
            ->where('status_sanksi', self::STATUS_AKTIF)
            ->orderByDesc('id_sanksi')
            ->first();
    }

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
                'organisasiTerlapor.akunOrganisasi:id_pengguna,nama,username,status_akun,wajib_pernyataan',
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
            $jangkaWaktuFinal = match (true) {
                $tingkat === self::TINGKAT_SEDANG => $jangkaWaktu,
                $tingkat === self::TINGKAT_TINGGI && $bentuk === self::BENTUK_PENANGGUHAN => self::DURASI_PENANGGUHAN_HARI,
                default => null,
            };
            $berlakuSampai = $jangkaWaktuFinal
                ? $now->copy()->addDays($jangkaWaktuFinal)
                : null;

            $keteranganFinal = trim((string) $keterangan);
            if ($keteranganFinal === '') {
                $keteranganFinal = match ($tingkat) {
                    self::TINGKAT_RENDAH => 'Sanksi pembinaan: akun wajib mencentang pernyataan kepatuhan pada login berikutnya.',
                    self::TINGKAT_SEDANG => 'Sanksi pembatasan fitur (' . self::labelFitur((string) $fitur) . ") selama {$jangkaWaktuFinal} hari.",
                    self::TINGKAT_TINGGI => $bentuk === self::BENTUK_PENANGGUHAN
                        ? 'Sanksi tingkat tinggi: akun organisasi ditangguhkan sementara selama ' . self::DURASI_PENANGGUHAN_HARI . ' hari.'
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
                'jangka_waktu'   => $jangkaWaktuFinal,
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
                'akun_organisasi'     => Pengguna::query()->select('id_pengguna', 'nama', 'username', 'status_akun', 'wajib_pernyataan')->find($akunOrganisasi->id_pengguna),
                'notifikasi'          => $notifikasi,
                'log_aktivitas'       => $logAktivitas,
            ];
        });
    }

    /**
     * ORMV-1-43: Ambil daftar akun organisasi yang ditangguhkan, dinonaktifkan, atau dikenai pembatasan fitur aktif.
     */
    public static function getAkunDikenaiSanksi(): array
    {
        PembatasanFitur::nonaktifkanKedaluwarsa();
        self::selesaikanPenangguhanKedaluwarsa();

        $organisasiList = Organisasi::query()
            ->select(
                'organisasi.id_organisasi',
                'organisasi.id_akun_organisasi',
                'organisasi.nama_organisasi',
                'organisasi.jenis_organisasi',
                'pengguna.status_akun',
                'pengguna.wajib_pernyataan'
            )
            ->join('pengguna', 'pengguna.id_pengguna', '=', 'organisasi.id_akun_organisasi')
            ->where(function ($query) {
                $query->whereIn('pengguna.status_akun', ['ditangguhkan', 'dinonaktifkan'])
                    ->orWhereExists(function ($subQuery) {
                        $subQuery->select(DB::raw(1))
                            ->from('pembatasan_fitur')
                            ->whereColumn('pembatasan_fitur.id_organisasi', 'organisasi.id_organisasi')
                            ->where('pembatasan_fitur.aktif', true);
                    });
            })
            ->orderBy('organisasi.nama_organisasi')
            ->get();

        if ($organisasiList->isEmpty()) {
            return [];
        }

        $idsOrganisasi = $organisasiList->pluck('id_organisasi')->all();

        $pembatasanMap = PembatasanFitur::query()
            ->select('id_pembatasan', 'id_organisasi', 'fitur', 'jangka_waktu', 'berlaku_sampai', 'dibuat_pada')
            ->whereIn('id_organisasi', $idsOrganisasi)
            ->where('aktif', true)
            ->orderByDesc('dibuat_pada')
            ->get()
            ->each(function ($item) {
                if ($item instanceof PembatasanFitur) {
                    $item->setAttribute('label_fitur', self::labelFitur((string) $item->fitur));
                }
            })
            ->groupBy('id_organisasi');

        $penangguhanMap = self::query()
            ->select('id_sanksi', 'id_organisasi', 'jangka_waktu', 'berlaku_sampai')
            ->whereIn('id_organisasi', $idsOrganisasi)
            ->where('tingkat_sanksi', self::TINGKAT_TINGGI)
            ->where('bentuk_sanksi', self::BENTUK_PENANGGUHAN)
            ->where('status_sanksi', self::STATUS_AKTIF)
            ->orderByDesc('id_sanksi')
            ->get()
            ->groupBy('id_organisasi');

        return $organisasiList->map(function ($org) use ($pembatasanMap, $penangguhanMap) {
            $pembatasanAktif = $pembatasanMap->get($org->id_organisasi, collect())->values();
            $pembatasanUtama = $pembatasanAktif->first();
            $penangguhanAktif = $penangguhanMap->get($org->id_organisasi)?->first();
            $jangkaWaktu = $pembatasanUtama?->jangka_waktu
                ?? ($org->status_akun === 'ditangguhkan' ? $penangguhanAktif?->jangka_waktu : null);
            $berlakuSampai = $pembatasanUtama?->berlaku_sampai
                ?? ($org->status_akun === 'ditangguhkan' ? $penangguhanAktif?->berlaku_sampai : null);

            return [
                'id_organisasi'         => (int) $org->id_organisasi,
                'nama_organisasi'       => $org->nama_organisasi,
                'jenis_organisasi'      => $org->jenis_organisasi,
                'status_akun'           => $org->status_akun,
                'wajib_pernyataan'      => (bool) $org->wajib_pernyataan,
                'fitur'                 => $pembatasanUtama?->fitur,
                'label_fitur'           => $pembatasanUtama ? self::labelFitur($pembatasanUtama->fitur) : null,
                'jangka_waktu'          => $jangkaWaktu,
                'berlaku_sampai'        => $berlakuSampai,
                'pembatasan_fitur'      => $pembatasanAktif,
                'bisa_aktifkan_akun'    => in_array($org->status_akun, ['ditangguhkan', 'dinonaktifkan'], true),
                'bisa_cabut_pembatasan' => $pembatasanAktif->isNotEmpty(),
            ];
        })->values()->all();
    }

    /**
     * ORMV-1-43: Ambil detail akun organisasi, pembatasan fitur aktif, dan riwayat pelanggaran.
     */
    public static function getDetailSanksi(int $idOrganisasi): ?array
    {
        PembatasanFitur::nonaktifkanKedaluwarsa($idOrganisasi);
        self::selesaikanPenangguhanKedaluwarsa($idOrganisasi);

        $organisasi = Organisasi::query()
            ->with('akunOrganisasi:id_pengguna,nama,username,status_akun,wajib_pernyataan')
            ->where('id_organisasi', $idOrganisasi)
            ->first();

        if (! $organisasi || ! $organisasi->akunOrganisasi) {
            return null;
        }

        $pembatasanAktif = PembatasanFitur::query()
            ->select('id_pembatasan', 'id_organisasi', 'id_riwayat', 'id_sanksi', 'fitur', 'jangka_waktu', 'berlaku_sampai', 'aktif', 'dibuat_pada')
            ->where('id_organisasi', $idOrganisasi)
            ->where('aktif', true)
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id_pembatasan')
            ->get()
            ->each(function ($item) {
                if ($item instanceof PembatasanFitur) {
                    $item->setAttribute('label_fitur', self::labelFitur((string) $item->fitur));
                }
            });

        $riwayatPelanggaran = RiwayatPelanggaran::query()
            ->select('id_riwayat', 'jenis', 'tingkat', 'keterangan', 'dicatat_pada')
            ->where('id_organisasi', $idOrganisasi)
            ->orderByDesc('dicatat_pada')
            ->orderByDesc('id_riwayat')
            ->get();

        $sanksiAktif = self::query()
            ->where('id_organisasi', $idOrganisasi)
            ->where('status_sanksi', self::STATUS_AKTIF)
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id_sanksi')
            ->get();

        $statusAkun = $organisasi->akunOrganisasi->status_akun;
        $pembatasanUtama = $pembatasanAktif->first();
        $penangguhanAktif = $sanksiAktif->first(
            fn ($s) => $s->tingkat_sanksi === self::TINGKAT_TINGGI && $s->bentuk_sanksi === self::BENTUK_PENANGGUHAN
        );
        $jangkaWaktu = $pembatasanUtama?->jangka_waktu
            ?? ($statusAkun === 'ditangguhkan' ? $penangguhanAktif?->jangka_waktu : null);
        $berlakuSampai = $pembatasanUtama?->berlaku_sampai
            ?? ($statusAkun === 'ditangguhkan' ? $penangguhanAktif?->berlaku_sampai : null);

        return [
            'id_organisasi'         => (int) $organisasi->id_organisasi,
            'nama_organisasi'       => $organisasi->nama_organisasi,
            'jenis_organisasi'      => $organisasi->jenis_organisasi,
            'status_organisasi'     => $organisasi->status_organisasi,
            'akun_organisasi'       => $organisasi->akunOrganisasi,
            'status_akun'           => $statusAkun,
            'wajib_pernyataan'      => (bool) $organisasi->akunOrganisasi->wajib_pernyataan,
            'fitur'                 => $pembatasanUtama?->fitur,
            'label_fitur'           => $pembatasanUtama ? self::labelFitur($pembatasanUtama->fitur) : null,
            'jangka_waktu'          => $jangkaWaktu,
            'berlaku_sampai'        => $berlakuSampai,
            'pembatasan_fitur'      => $pembatasanAktif,
            'sanksi_aktif'          => $sanksiAktif,
            'riwayat_pelanggaran'   => $riwayatPelanggaran,
            'bisa_aktifkan_akun'    => in_array($statusAkun, ['ditangguhkan', 'dinonaktifkan'], true),
            'bisa_cabut_pembatasan' => $pembatasanAktif->isNotEmpty(),
        ];
    }

    /**
     * ORMV-1-43: Aktifkan kembali akun (ditangguhkan/dinonaktifkan) atau cabut pembatasan fitur dalam satu transaksi.
     */
    public static function aktifkanKembali(int $idOrganisasi, string $aksi, int $idPenggunaAdmin): array
    {
        return DB::transaction(function () use ($idOrganisasi, $aksi, $idPenggunaAdmin) {
            $organisasi = Organisasi::where('id_organisasi', $idOrganisasi)
                ->lockForUpdate()
                ->first();

            if (! $organisasi) {
                return ['status' => 'not_found'];
            }

            $akunOrganisasi = Pengguna::where('id_pengguna', $organisasi->id_akun_organisasi)
                ->lockForUpdate()
                ->first();

            if (! $akunOrganisasi) {
                return ['status' => 'akun_not_found'];
            }

            $now = now();

            if ($aksi === self::AKSI_AKTIFKAN_AKUN) {
                if (! in_array($akunOrganisasi->status_akun, ['ditangguhkan', 'dinonaktifkan'], true)) {
                    return ['status' => 'akun_tidak_terkunci'];
                }

                // 1. UPDATE pengguna SET status_akun = 'aktif', wajib_pernyataan = 1
                $akunOrganisasi->update([
                    'status_akun'      => 'aktif',
                    'wajib_pernyataan' => true,
                ]);

                self::where('id_organisasi', $idOrganisasi)
                    ->where('tingkat_sanksi', self::TINGKAT_TINGGI)
                    ->where('status_sanksi', self::STATUS_AKTIF)
                    ->update([
                        'status_sanksi' => self::STATUS_DICABUT,
                        'dicabut_oleh'  => $idPenggunaAdmin,
                        'dicabut_pada'  => $now,
                    ]);
            } elseif ($aksi === self::AKSI_CABUT_PEMBATASAN) {
                $jumlahAktif = PembatasanFitur::where('id_organisasi', $idOrganisasi)
                    ->where('aktif', true)
                    ->lockForUpdate()
                    ->count();

                if ($jumlahAktif === 0) {
                    return ['status' => 'tidak_ada_pembatasan'];
                }

                // 1. UPDATE pembatasan_fitur SET aktif = 0, dicabut_oleh = :id_pengguna_admin, dicabut_pada = NOW()
                PembatasanFitur::where('id_organisasi', $idOrganisasi)
                    ->where('aktif', true)
                    ->update([
                        'aktif'        => false,
                        'dicabut_oleh' => $idPenggunaAdmin,
                        'dicabut_pada' => $now,
                    ]);

                self::where('id_organisasi', $idOrganisasi)
                    ->where('tingkat_sanksi', self::TINGKAT_SEDANG)
                    ->where('status_sanksi', self::STATUS_AKTIF)
                    ->update([
                        'status_sanksi' => self::STATUS_DICABUT,
                        'dicabut_oleh'  => $idPenggunaAdmin,
                        'dicabut_pada'  => $now,
                    ]);
            } else {
                return ['status' => 'invalid_aksi'];
            }

            // 2. INSERT INTO log_aktivitas
            $logAktivitas = LogAktivitas::create([
                'id_pengguna'     => $idPenggunaAdmin,
                'jenis_aktivitas' => 'moderasi',
                'keterangan'      => 'Aktifkan kembali akun atau cabut pembatasan',
                'waktu_aktivitas' => $now,
            ]);

            return [
                'status'        => 'ok',
                'aksi'          => $aksi,
                'detail'        => self::getDetailSanksi($idOrganisasi),
                'log_aktivitas' => $logAktivitas,
            ];
        });
    }
}