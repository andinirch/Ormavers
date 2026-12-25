<?php

namespace App\Models;

use App\Casts\SafeEncryptedString;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Organisasi extends Model
{
    use HasFactory;

    protected $table = 'organisasi';
    protected $primaryKey = 'id_organisasi';

    const CREATED_AT = 'dibuat_pada';
    const UPDATED_AT = 'diperbarui_pada';

    protected $fillable = [
        'id_universitas',
        'id_akun_organisasi',
        'id_bidang',
        'nama_organisasi',
        'jenis_organisasi',
        'nomor_telepon',
        'tahun_berdiri',
        'deskripsi',
        'alamat',
        'logo',
        'tanggal_mulai_sk',
        'tanggal_berakhir_sk',
        'status_organisasi',
    ];

    protected $hidden = [
        'tahun_berdiri',
    ];

    protected function casts(): array
    {
        return [
            'tahun_berdiri'       => SafeEncryptedString::class,
            'tanggal_mulai_sk'    => 'date',
            'tanggal_berakhir_sk' => 'date',
        ];
    }

    public function universitas(): BelongsTo
    {
        return $this->belongsTo(Universitas::class, 'id_universitas', 'id_universitas');
    }

    public function bidang(): BelongsTo
    {
        return $this->belongsTo(BidangOrganisasi::class, 'id_bidang', 'id_bidang');
    }

    public function akunOrganisasi(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'id_akun_organisasi', 'id_pengguna');
    }

    public function akun(): BelongsTo
    {
        return $this->belongsTo(Pengguna::class, 'id_akun_organisasi', 'id_pengguna');
    }

    public function induk(): BelongsTo
    {
        return $this->belongsTo(self::class, 'id_organisasi_induk', 'id_organisasi');
    }

    public function anak(): HasMany
    {
        return $this->hasMany(self::class, 'id_organisasi_induk', 'id_organisasi');
    }

    public function pendaftaran(): HasOne
    {
        return $this->hasOne(PendaftaranOrganisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function keanggotaan(): HasMany
    {
        return $this->hasMany(Keanggotaan::class, 'id_organisasi', 'id_organisasi');
    }

    public function portofolio(): HasMany
    {
        return $this->hasMany(Portofolio::class, 'id_organisasi', 'id_organisasi');
    }

    public function kontak(): HasMany
    {
        return $this->hasMany(KontakOrganisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function tambahBidangKustom(): HasOne
    {
        return $this->hasOne(TambahBidangOrganisasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class, 'id_organisasi', 'id_organisasi');
    }

    public function ajakanDikirim(): HasMany
    {
        return $this->hasMany(Ajakan::class, 'id_organisasi_pengirim', 'id_organisasi');
    }

    public function ajakanDiterima(): HasMany
    {
        return $this->hasMany(Ajakan::class, 'id_organisasi_tujuan', 'id_organisasi');
    }

    public function notifikasi(): HasMany
    {
        return $this->hasMany(Notifikasi::class, 'id_organisasi', 'id_organisasi');
    }

    public function laporanDiterima(): HasMany
    {
        return $this->hasMany(LaporanKonten::class, 'id_organisasi_terlapor', 'id_organisasi');
    }

    public function detailLaporanDikirim(): HasMany
    {
        return $this->hasMany(DetailLaporan::class, 'id_organisasi_pelapor', 'id_organisasi');
    }
}
