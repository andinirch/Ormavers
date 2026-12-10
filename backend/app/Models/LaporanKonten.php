<?php

namespace App\Models;

use App\Models\Event;
use App\Models\Portofolio;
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
                self::STATUS_MENUNGGU => 'Menunggu',
                self::STATUS_DITINJAU => 'Ditinjau',
                self::STATUS_SELESAI  => 'Selesai',
                self::STATUS_DITOLAK  => 'Ditolak',
                default               => ucfirst((string) $this->status_laporan),
            }
        );
    }

    public function scopeMenunggu($query)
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
     *
     * @param array{
     *   jenis_konten: string,
     *   id_konten: int,
     *   id_organisasi_terlapor: int,
     *   id_organisasi_pelapor: int,
     *   id_alasan_pelaporan: int,
     *   keterangan: string,
     *   bukti_path?: ?string,
     * } $data
     * @return array{laporan: LaporanKonten, detail: DetailLaporan}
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
                'event:id,id_organisasi,judul',
                'portofolio:id_portofolio,id_organisasi,judul',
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
     * ORMV-1-37: Ambil data konten (event atau portofolio) jika masih tersedia.
     */
    public static function getKonten(string $jenisKonten, ?int $idEvent, ?int $idPortofolio): ?array
    {
        if ($jenisKonten === self::JENIS_EVENT) {
            if (! $idEvent) {
                return null;
            }

            $event = Event::query()->find($idEvent);
            if (! $event) {
                return null;
            }

            return [
                'jenis_konten' => self::JENIS_EVENT,
                'id'           => $event->id,
                'judul'        => $event->judul ?? null,
                'data'         => $event->toArray(),
            ];
        }

        if ($jenisKonten === self::JENIS_PORTOFOLIO) {
            if (! $idPortofolio) {
                return null;
            }

            $portofolio = Portofolio::query()->find($idPortofolio);
            if (! $portofolio) {
                return null;
            }

            return [
                'jenis_konten' => self::JENIS_PORTOFOLIO,
                'id'           => $portofolio->id_portofolio,
                'judul'        => $portofolio->judul ?? null,
                'data'         => $portofolio->toArray(),
            ];
        }

        return null;
    }
}
