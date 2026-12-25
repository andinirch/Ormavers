<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Event extends Model
{
    use HasFactory;

    protected $table = 'event';
    protected $primaryKey = 'id';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    protected $fillable = [
        'id_organisasi',
        'id_kategori',
        'judul',
        'deskripsi',
        'tanggal_event',
        'start_time',
        'end_time',
        'location_name',
        'latitude',
        'longitude',
        'tag',
        'tautan_pendaftaran',
        'periode_mulai',
        'periode_selesai',
        'jangkauan_publikasi',
        'token_sharelink',
        'status_moderasi',
    ];

    protected $appends = [
        'status_pendaftaran',
        'has_kolaborasi',
    ];

    protected function casts(): array
    {
        return [
            'tanggal_event'   => 'datetime',
            'periode_mulai'   => 'datetime',
            'periode_selesai' => 'datetime',
            'latitude'        => 'float',
            'longitude'       => 'float',
        ];
    }

    /**
     * Batas akhir acara: tanggal_event + end_time, atau akhir hari bila end_time kosong.
     */
    public static function batasAkhirEvent($tanggalEvent, $endTime): ?Carbon
    {
        if (! $tanggalEvent) {
            return null;
        }

        $tanggal = $tanggalEvent instanceof \DateTimeInterface
            ? Carbon::instance($tanggalEvent)
            : Carbon::parse($tanggalEvent);

        $waktuAkhir = '23:59:59';
        if ($endTime) {
            $endTime = trim((string) $endTime);
            if (preg_match('/^(\d{1,2}):(\d{2})(?::\d{2})?$/', $endTime, $m)) {
                $waktuAkhir = sprintf('%02d:%02d:59', (int) $m[1], (int) $m[2]);
            }
        }

        return $tanggal->copy()->setTimeFromTimeString($waktuAkhir);
    }

    /**
     * Waktu mulai pelaksanaan event: tanggal_event + start_time
     * (atau sesuai jam yang melekat pada tanggal_event / 00:00:00 bila start_time kosong).
     */
    public static function waktuMulaiEvent($tanggalEvent, $startTime): ?Carbon
    {
        if (! $tanggalEvent) {
            return null;
        }

        $tanggal = $tanggalEvent instanceof \DateTimeInterface
            ? Carbon::instance($tanggalEvent)
            : Carbon::parse($tanggalEvent);

        if ($startTime) {
            $startTime = trim((string) $startTime);
            if (preg_match('/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/', $startTime, $m)) {
                $waktuMulai = sprintf('%02d:%02d:%02d', (int) $m[1], (int) $m[2], isset($m[3]) ? (int) $m[3] : 0);

                return $tanggal->copy()->setTimeFromTimeString($waktuMulai);
            }
        }

        return $tanggal->copy();
    }

    /**
     * Periksa apakah waktu pelaksanaan event sudah dimulai atau sudah selesai.
     */
    public static function sudahDimulai($tanggalEvent, $startTime, $endTime = null, ?Carbon $now = null): bool
    {
        $now = $now ? $now->copy() : Carbon::now();

        $batasAkhir = self::batasAkhirEvent($tanggalEvent, $endTime);
        if ($batasAkhir && $now->gt($batasAkhir)) {
            return true;
        }

        $waktuMulai = self::waktuMulaiEvent($tanggalEvent, $startTime);
        if (! $waktuMulai) {
            return false;
        }

        return $now->gte($waktuMulai);
    }

    public function isSudahDimulai(?Carbon $now = null): bool
    {
        return self::sudahDimulai($this->tanggal_event, $this->start_time, $this->end_time, $now);
    }

    /**
     * Periksa apakah waktu pelaksanaan event sudah melewati batas akhir acara.
     */
    public static function sudahSelesai($tanggalEvent, $endTime = null, ?Carbon $now = null): bool
    {
        $now = $now ? $now->copy() : Carbon::now();
        $batasAkhir = self::batasAkhirEvent($tanggalEvent, $endTime);

        return $batasAkhir !== null && $now->gt($batasAkhir);
    }

    public function isSudahSelesai(?Carbon $now = null): bool
    {
        return self::sudahSelesai($this->tanggal_event, $this->end_time, $now);
    }

    /**
     * Hitung status pendaftaran otomatis berdasarkan waktu saat ini (Asia/Jakarta):
     * - Selesai      : now > tanggal_event + end_time (atau akhir hari)
     * - Belum Dibuka : now < periode_mulai
     * - Ditutup      : now > periode_selesai
     * - Dibuka       : berada di dalam rentang periode pendaftaran
     */
    public static function resolveStatusPendaftaran(
        $tanggalEvent,
        $startTime,
        $endTime,
        $periodeMulai,
        $periodeSelesai,
        ?Carbon $now = null,
    ): string {
        $now = $now ? $now->copy() : Carbon::now();

        $batasAkhir = self::batasAkhirEvent($tanggalEvent, $endTime);
        if ($batasAkhir && $now->gt($batasAkhir)) {
            return 'Selesai';
        }

        $mulai = $periodeMulai instanceof \DateTimeInterface
            ? Carbon::instance($periodeMulai)
            : ($periodeMulai ? Carbon::parse($periodeMulai) : null);

        $selesai = $periodeSelesai instanceof \DateTimeInterface
            ? Carbon::instance($periodeSelesai)
            : ($periodeSelesai ? Carbon::parse($periodeSelesai) : null);

        if ($mulai && $now->lt($mulai)) {
            return 'Belum Dibuka';
        }

        if ($selesai && $now->gt($selesai)) {
            return 'Ditutup';
        }

        return 'Dibuka';
    }

    public function getStatusPendaftaranAttribute(): string
    {
        return self::resolveStatusPendaftaran(
            $this->tanggal_event,
            $this->start_time,
            $this->end_time,
            $this->periode_mulai,
            $this->periode_selesai,
        );
    }

    public function getHasKolaborasiAttribute(): bool
    {
        if ($this->relationLoaded('kolaborator')) {
            return $this->kolaborator->isNotEmpty();
        }

        return $this->kolaborator()->exists();
    }

    public function isDisuspend(): bool
    {
        return ($this->status_moderasi ?? 'aktif') === 'disuspend';
    }

    public function isDisembunyikan(): bool
    {
        return ($this->status_moderasi ?? 'aktif') === 'disembunyikan';
    }

    public function isTerkunciModerasi(): bool
    {
        return in_array($this->status_moderasi ?? 'aktif', ['disuspend', 'disembunyikan'], true);
    }

    public function scopeTidakDisuspend($query)
    {
        return $this->scopeAktifModerasi($query);
    }

    public function scopeAktifModerasi($query)
    {
        return $query->where(function ($q) {
            $q->whereNull('status_moderasi')
                ->orWhereNotIn('status_moderasi', ['disuspend', 'disembunyikan']);
        });
    }

    /**
     * Scope untuk event yang terlihat oleh suatu organisasi:
     * - Dibuat oleh organisasi tersebut, ATAU
     * - Diterima sebagai kolaborator, ATAU
     * - Diterima sebagai undangan.
     */
    public function scopeVisibelUntukOrganisasi($query, int $idOrganisasi)
    {
        return $query->where(function ($q) use ($idOrganisasi) {
            $q->where('id_organisasi', $idOrganisasi)
                ->orWhereHas('ajakan', function ($sub) use ($idOrganisasi) {
                    $sub->where('id_organisasi_tujuan', $idOrganisasi)
                        ->where('status', 'diterima');
                });
        });
    }

    public function organisasi(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function kategori(): BelongsTo
    {
        return $this->belongsTo(KategoriEvent::class, 'id_kategori', 'id');
    }

    public function posters(): HasMany
    {
        return $this->hasMany(EventPoster::class, 'id_event', 'id');
    }

    public function posterUtama(): HasOne
    {
        return $this->hasOne(EventPoster::class, 'id_event', 'id')->where('is_utama', true);
    }

    public function ajakan(): HasMany
    {
        return $this->hasMany(Ajakan::class, 'id_event', 'id');
    }

    public function kolaborator(): HasMany
    {
        return $this->hasMany(Ajakan::class, 'id_event', 'id')
            ->where('jenis', 'kolaborator')
            ->where('status', 'diterima');
    }

    public function undangan(): HasMany
    {
        return $this->hasMany(Ajakan::class, 'id_event', 'id')
            ->where('jenis', 'undangan')
            ->where('status', 'diterima');
    }

    public function notifikasi(): HasMany
    {
        return $this->hasMany(Notifikasi::class, 'id_event', 'id');
    }

    public function laporanKonten(): HasMany
    {
        return $this->hasMany(LaporanKonten::class, 'id_event', 'id');
    }
}