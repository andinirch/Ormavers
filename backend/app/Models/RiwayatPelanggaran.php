<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RiwayatPelanggaran extends Model
{
    use HasFactory;

    protected $table = 'riwayat_pelanggaran';
    protected $primaryKey = 'id_riwayat';

    public $timestamps = false;

    protected $fillable = [
        'id_organisasi',
        'id_sanksi',
        'id_laporan',
        'id_pengguna_admin',
        'jenis',
        'tingkat',
        'keterangan',
        'dicatat_pada',
    ];

    protected function casts(): array
    {
        return [
            'id_organisasi'     => 'integer',
            'id_sanksi'         => 'integer',
            'id_laporan'        => 'integer',
            'id_pengguna_admin' => 'integer',
            'dicatat_pada'      => 'datetime',
        ];
    }

    public function organisasi(): BelongsTo
    {
        return $this->belongsTo(Organisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function sanksi(): BelongsTo
    {
        return $this->belongsTo(SanksiAkun::class, 'id_sanksi', 'id_sanksi');
    }

    public function laporan(): BelongsTo
    {
        return $this->belongsTo(LaporanKonten::class, 'id_laporan', 'id_laporan');
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'id_pengguna_admin', 'id_pengguna');
    }
}