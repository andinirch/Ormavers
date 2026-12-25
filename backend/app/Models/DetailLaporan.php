<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class DetailLaporan extends Model
{
    use HasFactory;

    protected $table = 'detail_laporan';
    protected $primaryKey = 'id_detail_laporan';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    protected $fillable = [
        'id_laporan',
        'id_organisasi_pelapor',
        'id_alasan_pelaporan',
        'keterangan',
        'bukti_path',
        'status_detail',
    ];

    protected $appends = [
        'bukti_url',
        'status_label',
    ];

    protected function casts(): array
    {
        return [
            'id_laporan'            => 'integer',
            'id_organisasi_pelapor' => 'integer',
            'id_alasan_pelaporan'   => 'integer',
        ];
    }

    protected function buktiUrl(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->bukti_path ? Storage::disk('public')->url($this->bukti_path) : null
        );
    }

    protected function statusLabel(): Attribute
    {
        return Attribute::make(
            get: fn () => match ($this->status_detail) {
                LaporanKonten::STATUS_MENUNGGU => 'Menunggu',
                LaporanKonten::STATUS_DITINJAU => 'Ditinjau',
                LaporanKonten::STATUS_SELESAI  => 'Selesai',
                LaporanKonten::STATUS_DITOLAK  => 'Ditolak',
                default                        => ucfirst((string) $this->status_detail),
            }
        );
    }

    public function laporan(): BelongsTo
    {
        return $this->belongsTo(LaporanKonten::class, 'id_laporan', 'id_laporan');
    }

    public function organisasiPelapor(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi_pelapor', 'id_organisasi');
    }

    public function alasanPelaporan(): BelongsTo
    {
        return $this->belongsTo(AlasanPelaporan::class, 'id_alasan_pelaporan', 'id_alasan_pelaporan');
    }
}
