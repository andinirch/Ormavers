<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PembatasanFitur extends Model
{
    use HasFactory;

    protected $table = 'pembatasan_fitur';
    protected $primaryKey = 'id_pembatasan';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    protected $fillable = [
        'id_organisasi',
        'id_riwayat',
        'id_sanksi',
        'fitur',
        'jangka_waktu',
        'berlaku_sampai',
        'aktif',
        'dicabut_oleh',
        'dicabut_pada',
    ];

    protected function casts(): array
    {
        return [
            'id_organisasi'  => 'integer',
            'id_riwayat'     => 'integer',
            'id_sanksi'      => 'integer',
            'jangka_waktu'   => 'integer',
            'berlaku_sampai' => 'datetime',
            'aktif'          => 'boolean',
            'dicabut_oleh'   => 'integer',
            'dicabut_pada'   => 'datetime',
        ];
    }

    public function organisasi(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function riwayat(): BelongsTo
    {
        return $this->belongsTo(RiwayatPelanggaran::class, 'id_riwayat', 'id_riwayat');
    }

    public function sanksi(): BelongsTo
    {
        return $this->belongsTo(SanksiAkun::class, 'id_sanksi', 'id_sanksi');
    }

    public function pencabut(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'dicabut_oleh', 'id_pengguna');
    }
}