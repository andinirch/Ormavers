<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Percakapan extends Model
{
    use HasFactory;

    protected $table = 'percakapan';
    protected $primaryKey = 'id_percakapan';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    public const JENIS_ANTAR_ORGANISASI = 'antar_organisasi';
    public const JENIS_ADMINISTRATOR = 'administrator';

    protected $fillable = [
        'jenis',
        'id_organisasi_1',
        'id_organisasi_2',
        'id_kasus_terkait',
    ];

    protected function casts(): array
    {
        return [
            'id_organisasi_1'  => 'integer',
            'id_organisasi_2'  => 'integer',
            'id_kasus_terkait' => 'integer',
        ];
    }

    public function organisasi1(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi_1', 'id_organisasi');
    }

    public function organisasi2(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi_2', 'id_organisasi');
    }

    public function pesan(): HasMany
    {
        return $this->hasMany(Pesan::class, 'id_percakapan', 'id_percakapan');
    }
}