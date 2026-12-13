<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class LaporanKonten extends Model
{
    use HasFactory;

    protected $table = 'laporan_konten';
    protected $primaryKey = 'id_laporan';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    public const JENIS_EVENT = 'event';
    public const JENIS_PORTOFOLIO = 'portofolio';

    public const STATUS_MENUNGGU = 'menunggu';
    public const STATUS_DISUSPEND = 'disuspend';
    public const STATUS_DITINDAK = 'ditindak';
    public const STATUS_DITINJAU = 'ditinjau';
    public const STATUS_SELESAI = 'selesai';
    public const STATUS_DITOLAK = 'ditolak';

    protected $fillable = [
        'jenis_konten',
        'id_event',
        'id_portofolio',
        'id_organisasi_terlapor',
        'status_laporan',
        'jumlah_pelapor',
    ];

    protected $appends = [
        'status_label',
    ];

    protected function casts(): array
    {
        return [
            'id_event'               => 'integer',
            'id_portofolio'          => 'integer',
            'id_organisasi_terlapor' => 'integer',
            'jumlah_pelapor'         => 'integer',
        ];
    }

    protected function statusLabel(): Attribute
    {
        return Attribute::make(
            get: fn () => match ($this->status_laporan) {
                self::STATUS_MENUNGGU  => 'Menunggu',
                self::STATUS_DISUSPEND => 'Disuspend',
                self::STATUS_DITINDAK  => 'Ditindak',
                self::STATUS_DITINJAU  => 'Ditinjau',
                self::STATUS_SELESAI   => 'Selesai',
                self::STATUS_DITOLAK   => 'Ditolak',
                default                => ucfirst((string) $this->status_laporan),
            }
        );
    }

    public function scopeMenunggu(Builder $query): Builder
    {
    return $query->where('status_laporan', self::STATUS_MENUNGGU);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class, 'id_event', 'id');
    }

    public function portofolio(): BelongsTo
    {
        return $this->belongsTo(Portofolio::class, 'id_portofolio', 'id_portofolio');
    }

    public function organisasiTerlapor(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi_terlapor', 'id_organisasi');
    }

    public function detailLaporan(): HasMany
    {
        return $this->hasMany(DetailLaporan::class, 'id_laporan', 'id_laporan');
    }

    /**
     * ORMV-1-36: Cek apakah organisasi pelapor sudah pernah melaporkan konten tertentu.
     */
    public static function cekSudahDilaporkan(int $idOrganisasiPelapor, string $jenisKonten, int $idKonten): bool
    {
        $kolomTarget = $jenisKonten === self::JENIS_EVENT ? 'id_event' : 'id_portofolio';

        return DetailLaporan::where('id_organisasi_pelapor', $idOrganisasiPelapor)
            ->whereHas('laporan', function ($query) use ($jenisKonten, $kolomTarget, $idKonten) {
                $query->where('jenis_konten', $jenisKonten)
                    ->where($kolomTarget, $idKonten);
            })
            ->exists();
    }

    /**
     * ORMV-1-36: Ambil daftar alasan pelaporan dari master data.
     */
    public static function getAlasanPelaporan(): Collection
    {
        return AlasanPelaporan::select('id_alasan_pelaporan', 'nama_alasan', 'deskripsi')
            ->orderBy('id_alasan_pelaporan', 'asc')
            ->get();
    }

    /**
     * ORMV-1-36: Simpan laporan baru dan gabungkan ke kasus laporan konten yang sama.
     */
    public static function simpanLaporan(array $data): array
    {
        return DB::transaction(function () use ($data) {
            $jenisKonten = $data['jenis_konten'];
            $idKonten = (int) $data['id_konten'];
            $kolomTarget = $jenisKonten === self::JENIS_EVENT ? 'id_event' : 'id_portofolio';

            $laporan = self::where('jenis_konten', $jenisKonten)
                ->where($kolomTarget, $idKonten)
                ->lockForUpdate()
                ->first();

            if (! $laporan) {
                $laporan = self::create([
                    'jenis_konten'           => $jenisKonten,
                    'id_event'               => $jenisKonten === self::JENIS_EVENT ? $idKonten : null,
                    'id_portofolio'          => $jenisKonten === self::JENIS_PORTOFOLIO ? $idKonten : null,
                    'id_organisasi_terlapor' => (int) $data['id_organisasi_terlapor'],
                    'status_laporan'         => self::STATUS_MENUNGGU,
                    'jumlah_pelapor'         => 0,
                ]);
            }

            $detail = DetailLaporan::create([
                'id_laporan'            => $laporan->id_laporan,
                'id_organisasi_pelapor' => (int) $data['id_organisasi_pelapor'],
                'id_alasan_pelaporan'   => (int) $data['id_alasan_pelaporan'],
                'keterangan'            => $data['keterangan'],
                'bukti_path'            => $data['bukti_path'] ?? null,
                'status_detail'         => self::STATUS_MENUNGGU,
            ]);

            $jumlahPelapor = DetailLaporan::where('id_laporan', $laporan->id_laporan)->count();

            $updateLaporan = [
                'jumlah_pelapor' => $jumlahPelapor,
            ];
            if ($laporan->status_laporan !== self::STATUS_MENUNGGU) {
                $updateLaporan['status_laporan'] = self::STATUS_MENUNGGU;
            }
            $laporan->update($updateLaporan);

            return [
                'laporan' => $laporan->fresh(),
                'detail'  => $detail->fresh(['alasanPelaporan']),
            ];
        });
    }

    /**
     * ORMV-1-37: Ambil daftar kasus laporan konten beserta jumlah pelapor dan status.
     */
    public static function getDaftarLaporan(): Collection
    {
        return self::query()
            ->with([
                'organisasiTerlapor:id_organisasi,nama_organisasi,jenis_organisasi',
                'event:id,id_organisasi,judul,status_moderasi',
                'portofolio:id_portofolio,id_organisasi,judul,status_moderasi',
            ])
            ->withCount('detailLaporan as jumlah_pelapor_tercatat')
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id_laporan')
            ->get();
    }

    /**
     * ORMV-1-37: Ambil detail kasus laporan beserta data pelapor, alasan, dan bukti.
     */
    public static function getDetailLaporan(int $idLaporan): ?self
    {
        return self::query()
            ->with([
                'organisasiTerlapor:id_organisasi,nama_organisasi,jenis_organisasi',
                'detailLaporan' => function ($query) {
                    $query->with([
                        'organisasiPelapor:id_organisasi,nama_organisasi,jenis_organisasi',
                        'alasanPelaporan:id_alasan_pelaporan,nama_alasan,deskripsi',
                    ])->orderByDesc('dibuat_pada')->orderByDesc('id_detail_laporan');
                },
            ])
            ->where('id_laporan', $idLaporan)
            ->first();
    }

    /**
     * ORMV-1-37: Ambil data konten (event atau portofolio) beserta poster/dokumentasi jika masih tersedia.
     */
    public static function getKonten(string $jenisKonten, ?int $idEvent, ?int $idPortofolio): ?array
    {
        if ($jenisKonten === self::JENIS_EVENT) {
            if (! $idEvent) {
                return null;
            }

            $event = Event::query()
                ->with(['posterUtama', 'posters'])
                ->find($idEvent);

            if (! $event) {
                return null;
            }

            return [
                'jenis_konten'    => self::JENIS_EVENT,
                'id'              => $event->id,
                'judul'           => $event->judul ?? null,
                'status_moderasi' => $event->status_moderasi ?? 'aktif',
                'poster_utama'    => $event->posterUtama?->toArray(),
                'data'            => $event->toArray(),
            ];
        }

        if ($jenisKonten === self::JENIS_PORTOFOLIO) {
            if (! $idPortofolio) {
                return null;
            }

            $portofolio = Portofolio::query()
                ->with(['event.posterUtama'])
                ->find($idPortofolio);

            if (! $portofolio) {
                return null;
            }

            return [
                'jenis_konten'    => self::JENIS_PORTOFOLIO,
                'id'              => $portofolio->id_portofolio,
                'judul'           => $portofolio->judul ?? null,
                'status_moderasi' => $portofolio->status_moderasi ?? 'aktif',
                'dokumentasi'     => $portofolio->dokumentasi,
                'data'            => $portofolio->toArray(),
            ];
        }

        return null;
    }

    /**
     * ORMV-1-38: Suspend konten yang dilaporkan dalam satu transaksi database.
     *
     * @return array{
     *     status: string,
     *     laporan?: self,
     *     konten?: array,
     *     notifikasi?: Notifikasi,
     *     log_aktivitas?: LogAktivitas,
     * }
     */
    public static function suspendKonten(int $idLaporan, int $idPenggunaAdmin): array
    {
        return DB::transaction(function () use ($idLaporan, $idPenggunaAdmin) {
            $laporan = self::where('id_laporan', $idLaporan)
                ->lockForUpdate()
                ->first();

            if (! $laporan) {
                return ['status' => 'not_found'];
            }

            $idOrganisasiPemilik = (int) $laporan->id_organisasi_terlapor;
            $idEvent = null;
            $idPortofolio = null;
            $kontenRingkas = null;

            if ($laporan->jenis_konten === self::JENIS_EVENT) {
                $event = $laporan->id_event
                    ? Event::where('id', $laporan->id_event)->lockForUpdate()->first()
                    : null;

                if (! $event) {
                    return ['status' => 'konten_not_found'];
                }

                if ($event->isDisuspend() || $laporan->status_laporan === self::STATUS_DISUSPEND) {
                    return ['status' => 'already_suspended'];
                }

                // 1. UPDATE event SET status_moderasi = 'disuspend'
                $event->update([
                    'status_moderasi' => self::STATUS_DISUSPEND,
                ]);

                $idOrganisasiPemilik = (int) $event->id_organisasi;
                $idEvent = (int) $event->id;
                $kontenRingkas = [
                    'jenis_konten'    => self::JENIS_EVENT,
                    'id'              => $event->id,
                    'judul'           => $event->judul,
                    'status_moderasi' => $event->status_moderasi,
                ];
            } elseif ($laporan->jenis_konten === self::JENIS_PORTOFOLIO) {
                $portofolio = $laporan->id_portofolio
                    ? Portofolio::where('id_portofolio', $laporan->id_portofolio)->lockForUpdate()->first()
                    : null;

                if (! $portofolio) {
                    return ['status' => 'konten_not_found'];
                }

                if ($portofolio->isDisuspend() || $laporan->status_laporan === self::STATUS_DISUSPEND) {
                    return ['status' => 'already_suspended'];
                }

                // 1. UPDATE portofolio SET status_moderasi = 'disuspend'
                $portofolio->update([
                    'status_moderasi' => self::STATUS_DISUSPEND,
                ]);

                $idOrganisasiPemilik = (int) $portofolio->id_organisasi;
                $idPortofolio = (int) $portofolio->id_portofolio;
                $kontenRingkas = [
                    'jenis_konten'    => self::JENIS_PORTOFOLIO,
                    'id'              => $portofolio->id_portofolio,
                    'judul'           => $portofolio->judul,
                    'status_moderasi' => $portofolio->status_moderasi,
                ];
            } else {
                return ['status' => 'konten_not_found'];
            }

            // 2. UPDATE laporan_konten SET status_laporan = 'disuspend'
            $laporan->update([
                'status_laporan' => self::STATUS_DISUSPEND,
            ]);

            // 3. INSERT INTO notifikasi
            $notifikasi = Notifikasi::create([
                'id_organisasi' => $idOrganisasiPemilik,
                'id_event'      => $idEvent,
                'id_portofolio' => $idPortofolio,
                'jenis'         => 'moderasi',
                'pesan'         => 'Konten disuspend',
                'sudah_baca'    => false,
            ]);

            // 4. INSERT INTO log_aktivitas
            $logAktivitas = LogAktivitas::create([
                'id_pengguna'     => $idPenggunaAdmin,
                'jenis_aktivitas' => 'moderasi',
                'keterangan'      => 'Suspend konten',
                'waktu_aktivitas' => now(),
            ]);

            return [
                'status'        => 'ok',
                'laporan'       => $laporan->fresh(['organisasiTerlapor:id_organisasi,nama_organisasi,jenis_organisasi']),
                'konten'        => $kontenRingkas,
                'notifikasi'    => $notifikasi,
                'log_aktivitas' => $logAktivitas,
            ];
        });
    }

/**
  * ORMV-1-39: Konfirmasi pelanggaran dan sembunyikan konten dalam satu transaksi database.
  */
    public static function sembunyikanKonten(int $idLaporan, int $idPenggunaAdmin): array
    {
        return DB::transaction(function () use ($idLaporan, $idPenggunaAdmin) {
            $laporan = self::where('id_laporan', $idLaporan)
                ->lockForUpdate()
                ->first();

            if (! $laporan) {
                return ['status' => 'not_found'];
            }

            $idOrganisasiPemilik = (int) $laporan->id_organisasi_terlapor;
            $idEvent = null;
            $idPortofolio = null;
            $kontenRingkas = null;

            if ($laporan->jenis_konten === self::JENIS_EVENT) {
                $event = $laporan->id_event
                    ? Event::where('id', $laporan->id_event)->lockForUpdate()->first()
                    : null;

                if (! $event) {
                    return ['status' => 'konten_not_found'];
                }

                if ($event->isDisembunyikan() || $laporan->status_laporan === self::STATUS_DITINDAK) {
                    return ['status' => 'already_hidden'];
                }

                // 1. UPDATE event SET status_moderasi = 'disembunyikan'
                $event->update([
                    'status_moderasi' => 'disembunyikan',
                ]);

                $idOrganisasiPemilik = (int) $event->id_organisasi;
                $idEvent = (int) $event->id;
                $kontenRingkas = [
                    'jenis_konten'    => self::JENIS_EVENT,
                    'id'              => $event->id,
                    'judul'           => $event->judul,
                    'status_moderasi' => $event->status_moderasi,
                ];
            } elseif ($laporan->jenis_konten === self::JENIS_PORTOFOLIO) {
                $portofolio = $laporan->id_portofolio
                    ? Portofolio::where('id_portofolio', $laporan->id_portofolio)->lockForUpdate()->first()
                    : null;

                if (! $portofolio) {
                    return ['status' => 'konten_not_found'];
                }

                if ($portofolio->isDisembunyikan() || $laporan->status_laporan === self::STATUS_DITINDAK) {
                    return ['status' => 'already_hidden'];
                }

                // 1. UPDATE portofolio SET status_moderasi = 'disembunyikan'
                $portofolio->update([
                    'status_moderasi' => 'disembunyikan',
                ]);

                $idOrganisasiPemilik = (int) $portofolio->id_organisasi;
                $idPortofolio = (int) $portofolio->id_portofolio;
                $kontenRingkas = [
                    'jenis_konten'    => self::JENIS_PORTOFOLIO,
                    'id'              => $portofolio->id_portofolio,
                    'judul'           => $portofolio->judul,
                    'status_moderasi' => $portofolio->status_moderasi,
                ];
            } else {
                return ['status' => 'konten_not_found'];
            }

            // 2. UPDATE laporan_konten SET status_laporan = 'ditindak'
            $laporan->update([
                'status_laporan' => self::STATUS_DITINDAK,
            ]);

            // 3. INSERT INTO notifikasi
            $notifikasi = Notifikasi::create([
                'id_organisasi' => $idOrganisasiPemilik,
                'id_event'      => $idEvent,
                'id_portofolio' => $idPortofolio,
                'jenis'         => 'moderasi',
                'pesan'         => 'Konten disembunyikan karena melanggar',
                'sudah_baca'    => false,
            ]);

            // 4. INSERT INTO log_aktivitas
            $logAktivitas = LogAktivitas::create([
                'id_pengguna'     => $idPenggunaAdmin,
                'jenis_aktivitas' => 'moderasi',
                'keterangan'      => 'Konfirmasi pelanggaran',
                'waktu_aktivitas' => now(),
            ]);

            return [
                'status'        => 'ok',
                'laporan'       => $laporan->fresh(['organisasiTerlapor:id_organisasi,nama_organisasi,jenis_organisasi']),
                'konten'        => $kontenRingkas,
                'notifikasi'    => $notifikasi,
                'log_aktivitas' => $logAktivitas,
            ];
        });
    }

    /**
     * ORMV-1-40: Tolak laporan konten dan pulihkan status konten jika sebelumnya disuspend.
     */
    public static function tolakLaporan(int $idLaporan, int $idPenggunaAdmin, ?string $alasan = null): array
    {
        return DB::transaction(function () use ($idLaporan, $idPenggunaAdmin, $alasan) {
            $laporan = self::where('id_laporan', $idLaporan)
                ->lockForUpdate()
                ->first();

            if (! $laporan) {
                return ['status' => 'not_found'];
            }

            if ($laporan->status_laporan === self::STATUS_DITOLAK) {
                return ['status' => 'already_rejected'];
            }

            if (! in_array($laporan->status_laporan, [self::STATUS_MENUNGGU, self::STATUS_DISUSPEND], true)) {
                return ['status' => 'invalid_status'];
            }

            // 1. UPDATE laporan_konten SET status_laporan = 'ditolak'
            $laporan->update([
                'status_laporan' => self::STATUS_DITOLAK,
            ]);

            // 2. SELECT status_moderasi & [alt: Konten sedang disuspend] -> UPDATE SET status_moderasi = 'aktif'
            $kontenRingkas = null;
            $kontenDipulihkan = false;

            if ($laporan->jenis_konten === self::JENIS_EVENT && $laporan->id_event) {
                $event = Event::where('id', $laporan->id_event)
                    ->lockForUpdate()
                    ->first();

                if ($event) {
                    if ($event->isDisuspend()) {
                        $event->update([
                            'status_moderasi' => 'aktif',
                        ]);
                        $kontenDipulihkan = true;
                    }

                    $kontenRingkas = [
                        'jenis_konten'    => self::JENIS_EVENT,
                        'id'              => $event->id,
                        'judul'           => $event->judul,
                        'status_moderasi' => $event->status_moderasi ?? 'aktif',
                    ];
                }
            } elseif ($laporan->jenis_konten === self::JENIS_PORTOFOLIO && $laporan->id_portofolio) {
                $portofolio = Portofolio::where('id_portofolio', $laporan->id_portofolio)
                    ->lockForUpdate()
                    ->first();

                if ($portofolio) {
                    if ($portofolio->isDisuspend()) {
                        $portofolio->update([
                            'status_moderasi' => 'aktif',
                        ]);
                        $kontenDipulihkan = true;
                    }

                    $kontenRingkas = [
                        'jenis_konten'    => self::JENIS_PORTOFOLIO,
                        'id'              => $portofolio->id_portofolio,
                        'judul'           => $portofolio->judul,
                        'status_moderasi' => $portofolio->status_moderasi ?? 'aktif',
                    ];
                }
            }

            $alasanBersih = $alasan !== null ? trim($alasan) : '';
            $keteranganLog = $alasanBersih !== ''
                ? 'Tolak laporan: ' . $alasanBersih
                : 'Tolak laporan';

            // 3. INSERT INTO log_aktivitas
            $logAktivitas = LogAktivitas::create([
                'id_pengguna'     => $idPenggunaAdmin,
                'jenis_aktivitas' => 'moderasi',
                'keterangan'      => $keteranganLog,
                'waktu_aktivitas' => now(),
            ]);

            return [
                'status'            => 'ok',
                'laporan'           => $laporan->fresh(['organisasiTerlapor:id_organisasi,nama_organisasi,jenis_organisasi']),
                'konten'            => $kontenRingkas,
                'konten_dipulihkan' => $kontenDipulihkan,
                'alasan'            => $alasanBersih !== '' ? $alasanBersih : null,
                'log_aktivitas'     => $logAktivitas,
            ];
        });
    }

    /**
     * ORMV-1-41: Ambil status moderasi konten (event atau portofolio).
     */
    public static function getStatusKonten(string $jenisKonten, ?int $idEvent, ?int $idPortofolio): ?string
    {
        if ($jenisKonten === self::JENIS_EVENT) {
            if (! $idEvent) {
                return null;
            }

            $event = Event::query()->select('id', 'status_moderasi')->find($idEvent);

            return $event ? ($event->status_moderasi ?? 'aktif') : null;
        }

        if ($jenisKonten === self::JENIS_PORTOFOLIO) {
            if (! $idPortofolio) {
                return null;
            }

            $portofolio = Portofolio::query()->select('id_portofolio', 'status_moderasi')->find($idPortofolio);

            return $portofolio ? ($portofolio->status_moderasi ?? 'aktif') : null;
        }

        return null;
    }

    /**
     * ORMV-1-41: Hapus konten yang disuspend atau disembunyikan secara permanen dalam satu transaksi database.
     */
    public static function hapusKonten(int $idLaporan, int $idPenggunaAdmin): array
    {
        return DB::transaction(function () use ($idLaporan, $idPenggunaAdmin) {
            $laporan = self::where('id_laporan', $idLaporan)
                ->lockForUpdate()
                ->first();

            if (! $laporan) {
                return ['status' => 'not_found'];
            }

            $idOrganisasiPemilik = (int) $laporan->id_organisasi_terlapor;
            $posterPaths = [];
            $kontenRingkas = null;

            if ($laporan->jenis_konten === self::JENIS_EVENT) {
                $event = $laporan->id_event
                    ? Event::where('id', $laporan->id_event)->lockForUpdate()->first()
                    : null;

                if (! $event) {
                    return ['status' => 'konten_not_found'];
                }

                if (! $event->isTerkunciModerasi()) {
                    return ['status' => 'cannot_delete'];
                }

                $idOrganisasiPemilik = (int) $event->id_organisasi;
                $kontenRingkas = [
                    'jenis_konten'    => self::JENIS_EVENT,
                    'id'              => $event->id,
                    'judul'           => $event->judul,
                    'status_moderasi' => $event->status_moderasi,
                ];

                $posterPaths = EventPoster::where('id_event', $event->id)
                    ->pluck('path_file')
                    ->filter()
                    ->values()
                    ->all();

                // 1. Hapus data terkait event & event secara permanen
                EventPoster::where('id_event', $event->id)->delete();
                Ajakan::where('id_event', $event->id)->delete();
                Notifikasi::where('id_event', $event->id)->update(['id_event' => null]);
                Portofolio::where('id_event', $event->id)->update(['id_event' => null]);
                $event->delete();
            } elseif ($laporan->jenis_konten === self::JENIS_PORTOFOLIO) {
                $portofolio = $laporan->id_portofolio
                    ? Portofolio::where('id_portofolio', $laporan->id_portofolio)->lockForUpdate()->first()
                    : null;

                if (! $portofolio) {
                    return ['status' => 'konten_not_found'];
                }

                if (! $portofolio->isTerkunciModerasi()) {
                    return ['status' => 'cannot_delete'];
                }

                $idOrganisasiPemilik = (int) $portofolio->id_organisasi;
                $kontenRingkas = [
                    'jenis_konten'    => self::JENIS_PORTOFOLIO,
                    'id'              => $portofolio->id_portofolio,
                    'judul'           => $portofolio->judul,
                    'status_moderasi' => $portofolio->status_moderasi,
                ];

                // 1. Hapus portofolio secara permanen
                Notifikasi::where('id_portofolio', $portofolio->id_portofolio)->update(['id_portofolio' => null]);
                $portofolio->delete();
            } else {
                return ['status' => 'konten_not_found'];
            }

            // 2. UPDATE laporan_konten SET status_laporan = 'ditindak' (dan set FK konten menjadi NULL)
            $laporan->update([
                'id_event'       => null,
                'id_portofolio'  => null,
                'status_laporan' => self::STATUS_DITINDAK,
            ]);

            // 3. INSERT INTO notifikasi
            $notifikasi = Notifikasi::create([
                'id_organisasi' => $idOrganisasiPemilik,
                'jenis'         => 'moderasi',
                'pesan'         => 'Konten dihapus oleh Administrator',
                'sudah_baca'    => false,
            ]);

            // 4. INSERT INTO log_aktivitas
            $logAktivitas = LogAktivitas::create([
                'id_pengguna'     => $idPenggunaAdmin,
                'jenis_aktivitas' => 'moderasi',
                'keterangan'      => 'Hapus konten',
                'waktu_aktivitas' => now(),
            ]);

            return [
                'status'        => 'ok',
                'laporan'       => $laporan->fresh(['organisasiTerlapor:id_organisasi,nama_organisasi,jenis_organisasi']),
                'konten'        => $kontenRingkas,
                'poster_paths'  => $posterPaths,
                'notifikasi'    => $notifikasi,
                'log_aktivitas' => $logAktivitas,
            ];
        });
    }
}