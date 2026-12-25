<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Pesan extends Model
{
    use HasFactory;

    protected $table = 'pesan';
    protected $primaryKey = 'id_pesan';

    public $timestamps = false;

    public const SISI_ORGANISASI_1 = 'organisasi_1';
    public const SISI_ORGANISASI_2 = 'organisasi_2';
    public const SISI_ADMINISTRATOR = 'administrator';

    protected $fillable = [
        'id_percakapan',
        'id_pengguna_pengirim',
        'sisi_pengirim',
        'isi',
        'dikirim_pada',
        'dibaca_pada',
    ];

    protected function casts(): array
    {
        return [
            'id_percakapan'        => 'integer',
            'id_pengguna_pengirim' => 'integer',
            'dikirim_pada'         => 'datetime',
            'dibaca_pada'          => 'datetime',
        ];
    }

    public function percakapan(): BelongsTo
    {
        return $this->belongsTo(Percakapan::class, 'id_percakapan', 'id_percakapan');
    }

    public function pengirim(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'id_pengguna_pengirim', 'id_pengguna');
    }
}