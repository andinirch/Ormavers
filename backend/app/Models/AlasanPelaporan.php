<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AlasanPelaporan extends Model
{
    use HasFactory;

    protected $table = 'alasan_pelaporan';
    protected $primaryKey = 'id_alasan_pelaporan';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    protected $fillable = [
        'nama_alasan',
        'deskripsi',
    ];

    public function detailLaporan(): HasMany
    {
        return $this->hasMany(DetailLaporan::class, 'id_alasan_pelaporan', 'id_alasan_pelaporan');
    }
}
