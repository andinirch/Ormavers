<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Portofolio extends Model
{
    use HasFactory;

    protected $table = 'portofolio';
    protected $primaryKey = 'id_portofolio';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    protected $fillable = [
        'id_organisasi',
        'id_event',
        'judul',
        'tahun',
        'deskripsi',
        'dokumentasi',
        'youtube_url',
        'status_moderasi',
    ];

    protected function casts(): array
    {
        return [
            'id_event' => 'integer',
            'tahun'    => 'integer',
        ];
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

    public function organisasi(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class, 'id_event', 'id');
    }

    public function laporanKonten(): HasMany
    {
        return $this->hasMany(LaporanKonten::class, 'id_portofolio', 'id_portofolio');
    }
}