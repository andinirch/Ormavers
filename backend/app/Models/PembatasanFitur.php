<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;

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

    /**
     * Nonaktifkan pembatasan fitur yang masa berlakunya sudah habis (status_sanksi -> selesai).
     */
    public static function nonaktifkanKedaluwarsa(?int $idOrganisasi = null): void
    {
        $query = self::query()
            ->where('aktif', true)
            ->whereNotNull('berlaku_sampai')
            ->where('berlaku_sampai', '<=', now());

        if ($idOrganisasi !== null) {
            $query->where('id_organisasi', $idOrganisasi);
        }

        $kedaluwarsa = $query->get(['id_pembatasan', 'id_sanksi']);

        if ($kedaluwarsa->isEmpty()) {
            return;
        }

        $idsPembatasan = $kedaluwarsa->pluck('id_pembatasan')->all();
        $idsSanksi = $kedaluwarsa->pluck('id_sanksi')->filter()->unique()->values()->all();

        DB::transaction(function () use ($idsPembatasan, $idsSanksi) {
            self::whereIn('id_pembatasan', $idsPembatasan)
                ->where('aktif', true)
                ->update(['aktif' => false]);

            if ($idsSanksi !== []) {
                SanksiAkun::whereIn('id_sanksi', $idsSanksi)
                    ->where('tingkat_sanksi', SanksiAkun::TINGKAT_SEDANG)
                    ->where('status_sanksi', SanksiAkun::STATUS_AKTIF)
                    ->update(['status_sanksi' => SanksiAkun::STATUS_SELESAI]);
            }
        });
    }

    /**
     * Ambil pembatasan fitur aktif untuk organisasi dan kode fitur tertentu.
     */
    public static function cariPembatasanAktif(int $idOrganisasi, string $fitur): ?self
    {
        self::nonaktifkanKedaluwarsa($idOrganisasi);

        return self::query()
            ->where('id_organisasi', $idOrganisasi)
            ->where('fitur', $fitur)
            ->where('aktif', true)
            ->orderByDesc('berlaku_sampai')
            ->orderByDesc('id_pembatasan')
            ->first();
    }
}
