<?php

namespace App\Models;

use App\Casts\SafeEncryptedString;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProfilAnggota extends Model
{
    use HasFactory;

    protected $table = 'profil_anggota';
    protected $primaryKey = 'id_profil_anggota';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    protected $fillable = [
        'id_pengguna',
        'nim',
        'nomor_whatsapp',
        'nama_ibu_kandung',
        'nama_restoran_favorit',
        'foto_ktm',
        'foto_profil',
        'id_universitas',
    ];

    protected $hidden = [
        'nama_ibu_kandung',
        'nama_restoran_favorit',
    ];

    protected function casts(): array
    {
        return [
            'nama_ibu_kandung'      => SafeEncryptedString::class,
            'nama_restoran_favorit' => SafeEncryptedString::class,
        ];
    }

    public function pengguna(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'id_pengguna', 'id_pengguna');
    }

    public function universitas(): BelongsTo
    {
        return $this->belongsTo(Universitas::class, 'id_universitas', 'id_universitas');
    }
}
