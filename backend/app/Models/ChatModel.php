<?php

namespace App\Models;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ChatModel
{
    /**
     * ORMV-1-45: Cari percakapan yang sudah ada atau buat percakapan baru.
     * - Antar organisasi: id_organisasi terkecil disimpan di id_organisasi_1, terbesar di id_organisasi_2.
     * - Dengan Administrator: jenis = 'administrator', id_organisasi_1 = pengirim, id_organisasi_2 = NULL.
     */
    public static function cariAtauBuatPercakapan(int $idOrganisasiPengirim, ?int $idOrganisasiTujuan = null): array
    {
        return DB::transaction(function () use ($idOrganisasiPengirim, $idOrganisasiTujuan) {
            if ($idOrganisasiTujuan === null) {
                $jenis = Percakapan::JENIS_ADMINISTRATOR;
                $org1 = $idOrganisasiPengirim;
                $org2 = null;

                $existing = Percakapan::query()
                    ->where('jenis', $jenis)
                    ->where('id_organisasi_1', $org1)
                    ->whereNull('id_organisasi_2')
                    ->lockForUpdate()
                    ->first();
            } else {
                $jenis = Percakapan::JENIS_ANTAR_ORGANISASI;
                $org1 = min($idOrganisasiPengirim, $idOrganisasiTujuan);
                $org2 = max($idOrganisasiPengirim, $idOrganisasiTujuan);

                $existing = Percakapan::query()
                    ->where('jenis', $jenis)
                    ->where('id_organisasi_1', $org1)
                    ->where('id_organisasi_2', $org2)
                    ->lockForUpdate()
                    ->first();
            }

            if ($existing) {
                return [
                    'percakapan' => $existing,
                    'baru_dibuat' => false,
                ];
            }

            $baru = Percakapan::create([
                'jenis'           => $jenis,
                'id_organisasi_1' => $org1,
                'id_organisasi_2' => $org2,
            ]);

            return [
                'percakapan'  => $baru,
                'baru_dibuat' => true,
            ];
        });
    }

    /**
     * Tentukan posisi pengguna pada percakapan ('organisasi_1', 'organisasi_2', atau 'administrator').
     * Mengembalikan null jika pengguna bukan peserta percakapan tersebut.
     */
    public static function tentukanSisiPengguna(Percakapan $percakapan, string $peran, ?int $idOrganisasi): ?string
    {
        if ($peran === 'administrator') {
            return $percakapan->jenis === Percakapan::JENIS_ADMINISTRATOR
                ? Pesan::SISI_ADMINISTRATOR
                : null;
        }

        if ($peran === 'akun_organisasi' && $idOrganisasi !== null) {
            if ($percakapan->jenis === Percakapan::JENIS_ADMINISTRATOR) {
                return (int) $percakapan->id_organisasi_1 === $idOrganisasi
                    ? Pesan::SISI_ORGANISASI_1
                    : null;
            }

            if ($percakapan->jenis === Percakapan::JENIS_ANTAR_ORGANISASI) {
                if ((int) $percakapan->id_organisasi_1 === $idOrganisasi) {
                    return Pesan::SISI_ORGANISASI_1;
                }

                if ((int) $percakapan->id_organisasi_2 === $idOrganisasi) {
                    return Pesan::SISI_ORGANISASI_2;
                }
            }
        }

        return null;
    }

    /**
     * ORMV-1-45: Ambil daftar percakapan, pesan terakhir, jumlah pesan belum dibaca, dan waktu aktif terakhir lawan bicara.
     */
    public static function getDaftarPercakapan(int $idPengguna, string $peran, ?int $idOrganisasi): array
    {
        $query = Percakapan::query()
            ->with([
                'organisasi1:id_organisasi,id_akun_organisasi,nama_organisasi,jenis_organisasi,logo',
                'organisasi1.akunOrganisasi:id_pengguna,terakhir_aktif',
                'organisasi2:id_organisasi,id_akun_organisasi,nama_organisasi,jenis_organisasi,logo',
                'organisasi2.akunOrganisasi:id_pengguna,terakhir_aktif',
            ]);

        if ($peran === 'administrator') {
            $query->where('jenis', Percakapan::JENIS_ADMINISTRATOR);
        } elseif ($peran === 'akun_organisasi' && $idOrganisasi !== null) {
            $query->where(function ($q) use ($idOrganisasi) {
                $q->where('id_organisasi_1', $idOrganisasi)
                    ->orWhere('id_organisasi_2', $idOrganisasi);
            });
        } else {
            return [];
        }

        $percakapanList = $query->get();

        if ($percakapanList->isEmpty()) {
            return [];
        }

        $idsPercakapan = $percakapanList->pluck('id_percakapan')->all();

        // Pesan terakhir untuk setiap percakapan
        $pesanTerakhirIds = Pesan::query()
            ->select(DB::raw('MAX(id_pesan) as max_id'))
            ->whereIn('id_percakapan', $idsPercakapan)
            ->groupBy('id_percakapan')
            ->pluck('max_id');

        $pesanTerakhirMap = $pesanTerakhirIds->isNotEmpty()
            ? Pesan::query()
                ->leftJoin('pengguna', 'pengguna.id_pengguna', '=', 'pesan.id_pengguna_pengirim')
                ->select(
                    'pesan.id_pesan',
                    'pesan.id_percakapan',
                    'pesan.id_pengguna_pengirim',
                    'pesan.sisi_pengirim',
                    'pesan.isi',
                    'pesan.dikirim_pada',
                    'pengguna.nama as nama_pengirim'
                )
                ->whereIn('pesan.id_pesan', $pesanTerakhirIds)
                ->get()
                ->keyBy('id_percakapan')
            : collect();

        // Hitung jumlah pesan belum dibaca per percakapan sesuai sisi pengguna
        $belumDibacaRaw = Pesan::query()
            ->select('id_percakapan', 'sisi_pengirim', DB::raw('COUNT(*) as jumlah'))
            ->whereIn('id_percakapan', $idsPercakapan)
            ->whereNull('dibaca_pada')
            ->groupBy('id_percakapan', 'sisi_pengirim')
            ->get()
            ->groupBy('id_percakapan');

        // Waktu terakhir_aktif Administrator (dipakai jika lawan bicara adalah Administrator)
        $maxTerakhirAktifAdminRaw = Pengguna::query()
            ->where('peran', 'administrator')
            ->max('terakhir_aktif');
        $maxTerakhirAktifAdmin = $maxTerakhirAktifAdminRaw ? Carbon::parse($maxTerakhirAktifAdminRaw) : null;

        $batasOnline = now()->subMinutes(5);

        $hasil = $percakapanList->map(function (Percakapan $percakapan) use (
            $peran,
            $idOrganisasi,
            $pesanTerakhirMap,
            $belumDibacaRaw,
            $maxTerakhirAktifAdmin,
            $batasOnline
        ) {
            $sisiPengguna = self::tentukanSisiPengguna($percakapan, $peran, $idOrganisasi);

            $unreadRows = $belumDibacaRaw->get($percakapan->id_percakapan, collect());
            $jumlahBelumDibaca = (int) $unreadRows
                ->filter(fn ($row) => $row->sisi_pengirim !== $sisiPengguna)
                ->sum('jumlah');

            // Tentukan lawan bicara & waktu terakhir_aktif
            if ($percakapan->jenis === Percakapan::JENIS_ADMINISTRATOR && $peran === 'akun_organisasi') {
                $terakhirAktif = $maxTerakhirAktifAdmin;
                $lawanBicara = [
                    'tipe'             => 'administrator',
                    'id_organisasi'    => null,
                    'nama'             => 'Administrator Ormavers',
                    'jenis_organisasi' => null,
                    'logo'             => null,
                ];
            } else {
                $orgLawan = ($percakapan->jenis === Percakapan::JENIS_ANTAR_ORGANISASI
                    && (int) $percakapan->id_organisasi_1 === $idOrganisasi)
                    ? $percakapan->organisasi2
                    : $percakapan->organisasi1;

                $terakhirAktifRaw = $orgLawan?->akunOrganisasi?->terakhir_aktif;
                $terakhirAktif = $terakhirAktifRaw ? Carbon::parse($terakhirAktifRaw) : null;

                $lawanBicara = [
                    'tipe'             => 'organisasi',
                    'id_organisasi'    => $orgLawan?->id_organisasi,
                    'nama'             => $orgLawan?->nama_organisasi ?? 'Organisasi',
                    'jenis_organisasi' => $orgLawan?->jenis_organisasi,
                    'logo'             => $orgLawan?->logo,
                ];
            }

            $pesanTerakhir = $pesanTerakhirMap->get($percakapan->id_percakapan);
            $waktuTerakhir = $pesanTerakhir?->dikirim_pada
                ? Carbon::parse($pesanTerakhir->dikirim_pada)
                : ($percakapan->diperbarui_pada ?? $percakapan->dibuat_pada);

            $statusOnline = $terakhirAktif !== null && $terakhirAktif->gte($batasOnline);

            return [
                'id_percakapan'       => (int) $percakapan->id_percakapan,
                'jenis'               => $percakapan->jenis,
                'sisi_pengguna'       => $sisiPengguna,
                'lawan_bicara'        => $lawanBicara,
                'pesan_terakhir'      => $pesanTerakhir ? [
                    'id_pesan'      => (int) $pesanTerakhir->id_pesan,
                    'isi'           => $pesanTerakhir->isi,
                    'sisi_pengirim' => $pesanTerakhir->sisi_pengirim,
                    'nama_pengirim' => $pesanTerakhir->nama_pengirim,
                    'dikirim_pada'  => $pesanTerakhir->dikirim_pada,
                ] : null,
                'waktu_terakhir'      => $waktuTerakhir?->toISOString(),
                'jumlah_belum_dibaca' => $jumlahBelumDibaca,
                'terakhir_aktif'      => $terakhirAktif?->toISOString(),
                'status_online'       => $statusOnline,
                '_sort_ts'            => $waktuTerakhir ? $waktuTerakhir->timestamp : 0,
            ];
        });

        return $hasil
            ->sortByDesc('_sort_ts')
            ->map(function (array $item) {
                unset($item['_sort_ts']);

                return $item;
            })
            ->values()
            ->all();
    }

    /**
     * ORMV-1-45: Ambil riwayat pesan dalam percakapan dan tandai pesan lawan bicara sebagai terbaca.
     */
    public static function getRiwayatPesan(int $idPercakapan, string $sisiPembuka)
    {
        return DB::transaction(function () use ($idPercakapan, $sisiPembuka) {
            Pesan::query()
                ->where('id_percakapan', $idPercakapan)
                ->where('sisi_pengirim', '!=', $sisiPembuka)
                ->whereNull('dibaca_pada')
                ->update([
                    'dibaca_pada' => now(),
                ]);

            return Pesan::query()
                ->leftJoin('pengguna', 'pengguna.id_pengguna', '=', 'pesan.id_pengguna_pengirim')
                ->select(
                    'pesan.id_pesan',
                    'pesan.id_percakapan',
                    'pesan.id_pengguna_pengirim',
                    'pengguna.nama as nama_pengirim',
                    'pengguna.peran as peran_pengirim',
                    'pesan.sisi_pengirim',
                    'pesan.isi',
                    'pesan.dikirim_pada',
                    'pesan.dibaca_pada'
                )
                ->where('pesan.id_percakapan', $idPercakapan)
                ->orderBy('pesan.dikirim_pada', 'asc')
                ->orderBy('pesan.id_pesan', 'asc')
                ->get()
                ->map(function ($pesan) use ($sisiPembuka) {
                    return [
                        'id_pesan'             => (int) $pesan->id_pesan,
                        'id_percakapan'        => (int) $pesan->id_percakapan,
                        'id_pengguna_pengirim' => (int) $pesan->id_pengguna_pengirim,
                        'nama_pengirim'        => $pesan->nama_pengirim,
                        'peran_pengirim'       => $pesan->peran_pengirim,
                        'sisi_pengirim'        => $pesan->sisi_pengirim,
                        'adalah_pengirim_saya' => $pesan->sisi_pengirim === $sisiPembuka,
                        'isi'                  => $pesan->isi,
                        'dikirim_pada'         => $pesan->dikirim_pada,
                        'dibaca_pada'          => $pesan->dibaca_pada,
                        'sudah_dibaca'         => $pesan->dibaca_pada !== null,
                    ];
                })
                ->values();
        });
    }

    /**
     * ORMV-1-45: Simpan pesan teks baru ke database dan perbarui timestamp percakapan.
     */
    public static function simpanPesan(int $idPercakapan, int $idPenggunaPengirim, string $sisiPengirim, string $isi): array
    {
        return DB::transaction(function () use ($idPercakapan, $idPenggunaPengirim, $sisiPengirim, $isi) {
            $now = now();

            $pesan = Pesan::create([
                'id_percakapan'        => $idPercakapan,
                'id_pengguna_pengirim' => $idPenggunaPengirim,
                'sisi_pengirim'        => $sisiPengirim,
                'isi'                  => $isi,
                'dikirim_pada'         => $now,
                'dibaca_pada'          => null,
            ]);

            Percakapan::query()
                ->where('id_percakapan', $idPercakapan)
                ->update([
                    'diperbarui_pada' => $now,
                ]);

            $pengirim = Pengguna::query()
                ->select('id_pengguna', 'nama', 'peran')
                ->find($idPenggunaPengirim);

            return [
                'id_pesan'             => (int) $pesan->id_pesan,
                'id_percakapan'        => (int) $pesan->id_percakapan,
                'id_pengguna_pengirim' => (int) $pesan->id_pengguna_pengirim,
                'nama_pengirim'        => $pengirim?->nama,
                'peran_pengirim'       => $pengirim?->peran,
                'sisi_pengirim'        => $pesan->sisi_pengirim,
                'adalah_pengirim_saya' => true,
                'isi'                  => $pesan->isi,
                'dikirim_pada'         => $pesan->dikirim_pada?->toISOString(),
                'dibaca_pada'          => null,
                'sudah_dibaca'         => false,
            ];
        });
    }
}