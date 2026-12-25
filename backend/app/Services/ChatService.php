<?php

namespace App\Services;

use App\Models\ChatModel;
use App\Models\Organisasi;
use App\Models\Pengguna;
use App\Models\Percakapan;
use Illuminate\Support\Carbon;

class ChatService
{
    /**
     * Resolve konteks aktor chat (hanya Akun Organisasi dan Administrator yang diizinkan).
     */
    protected function resolveKonteksChat(Pengguna $pengguna): array
    {
        if ($pengguna->peran === 'administrator') {
            return [
                'peran'         => 'administrator',
                'id_organisasi' => null,
            ];
        }

        if ($pengguna->peran === 'akun_organisasi') {
            $organisasi = Organisasi::query()
                ->select('id_organisasi', 'nama_organisasi', 'jenis_organisasi', 'status_organisasi')
                ->where('id_akun_organisasi', $pengguna->id_pengguna)
                ->first();

            if (! $organisasi) {
                return [
                    'error'  => 'Data organisasi untuk akun ini tidak ditemukan',
                    'status' => 404,
                ];
            }

            return [
                'peran'         => 'akun_organisasi',
                'id_organisasi' => (int) $organisasi->id_organisasi,
                'organisasi'    => $organisasi,
            ];
        }

        return [
            'error'  => 'Fitur chat hanya tersedia untuk Akun Organisasi dan Administrator',
            'status' => 403,
        ];
    }

    /**
     * Bangun metadata percakapan dan status online lawan bicara.
     */
    protected function formatInfoPercakapan(Percakapan $percakapan, string $peran, string $sisiPengguna): array
    {
        $percakapan->loadMissing([
            'organisasi1:id_organisasi,id_akun_organisasi,nama_organisasi,jenis_organisasi,logo',
            'organisasi1.akunOrganisasi:id_pengguna,terakhir_aktif',
            'organisasi2:id_organisasi,id_akun_organisasi,nama_organisasi,jenis_organisasi,logo',
            'organisasi2.akunOrganisasi:id_pengguna,terakhir_aktif',
        ]);

        $batasOnline = now()->subMinutes(5);

        if ($percakapan->jenis === Percakapan::JENIS_ADMINISTRATOR && $peran === 'akun_organisasi') {
            $maxAdminRaw = Pengguna::query()
                ->where('peran', 'administrator')
                ->max('terakhir_aktif');
            $terakhirAktif = $maxAdminRaw ? Carbon::parse($maxAdminRaw) : null;

            $lawanBicara = [
                'tipe'             => 'administrator',
                'id_organisasi'    => null,
                'nama'             => 'Administrator Ormavers',
                'jenis_organisasi' => null,
                'logo'             => null,
            ];
        } else {
            $orgLawan = ($percakapan->jenis === Percakapan::JENIS_ANTAR_ORGANISASI
                && $sisiPengguna === 'organisasi_1')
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

        return [
            'id_percakapan'   => (int) $percakapan->id_percakapan,
            'jenis'           => $percakapan->jenis,
            'sisi_pengguna'   => $sisiPengguna,
            'lawan_bicara'    => $lawanBicara,
            'terakhir_aktif'  => $terakhirAktif?->toISOString(),
            'status_online'   => $terakhirAktif !== null && $terakhirAktif->gte($batasOnline),
            'dibuat_pada'     => $percakapan->dibuat_pada?->toISOString(),
            'diperbarui_pada' => $percakapan->diperbarui_pada?->toISOString(),
        ];
    }

    /**
     * ORMV-1-45: Ambil daftar percakapan pengguna.
     */
    public function daftarPercakapan(Pengguna $pengguna): array
    {
        $konteks = $this->resolveKonteksChat($pengguna);
        if (isset($konteks['error'])) {
            return $konteks;
        }

        $daftar = ChatModel::getDaftarPercakapan(
            (int) $pengguna->id_pengguna,
            $konteks['peran'],
            $konteks['id_organisasi']
        );

        $totalBelumDibaca = array_sum(array_column($daftar, 'jumlah_belum_dibaca'));

        return [
            'empty' => count($daftar) === 0,
            'data'  => [
                'daftar_percakapan'  => $daftar,
                'total_belum_dibaca' => $totalBelumDibaca,
            ],
        ];
    }

    /**
     * ORMV-1-45: Mulai percakapan baru (atau buka yang sudah ada) dari profil organisasi lain atau Hubungi Administrator.
     */
    public function mulaiPercakapan(Pengguna $pengguna, array $input): array
    {
        $konteks = $this->resolveKonteksChat($pengguna);
        if (isset($konteks['error'])) {
            return $konteks;
        }

        if ($konteks['peran'] !== 'akun_organisasi') {
            return [
                'error'  => 'Hanya Akun Organisasi yang dapat memulai percakapan baru',
                'status' => 403,
            ];
        }

        $tujuanTipe = strtolower(trim((string) ($input['tujuan'] ?? '')));
        $idTujuanRaw = $input['id_organisasi_tujuan'] ?? null;

        if ($tujuanTipe === 'administrator' || $idTujuanRaw === null || $idTujuanRaw === '') {
            $idOrganisasiTujuan = null;
        } else {
            if (! is_numeric($idTujuanRaw) || (int) $idTujuanRaw < 1) {
                return [
                    'error'  => 'Organisasi tujuan tidak valid',
                    'status' => 422,
                ];
            }

            $idOrganisasiTujuan = (int) $idTujuanRaw;

            if ($idOrganisasiTujuan === $konteks['id_organisasi']) {
                return [
                    'error'  => 'Tidak dapat memulai percakapan dengan organisasi sendiri',
                    'status' => 422,
                ];
            }

            $orgTujuan = Organisasi::query()
                ->select('id_organisasi', 'status_organisasi')
                ->where('id_organisasi', $idOrganisasiTujuan)
                ->first();

            if (! $orgTujuan || $orgTujuan->status_organisasi !== 'aktif') {
                return [
                    'error'  => 'Organisasi tujuan tidak ditemukan',
                    'status' => 404,
                ];
            }
        }

        $hasil = ChatModel::cariAtauBuatPercakapan($konteks['id_organisasi'], $idOrganisasiTujuan);
        /** @var Percakapan $percakapan */
        $percakapan = $hasil['percakapan'];

        $sisiPengguna = ChatModel::tentukanSisiPengguna(
            $percakapan,
            $konteks['peran'],
            $konteks['id_organisasi']
        );

        $riwayatPesan = ChatModel::getRiwayatPesan((int) $percakapan->id_percakapan, $sisiPengguna);

        return [
            'status_code' => $hasil['baru_dibuat'] ? 201 : 200,
            'message'     => $hasil['baru_dibuat']
                ? 'Percakapan baru berhasil dibuat'
                : 'Percakapan berhasil dibuka',
            'data'        => [
                'baru_dibuat'   => $hasil['baru_dibuat'],
                'percakapan'    => $this->formatInfoPercakapan($percakapan, $konteks['peran'], $sisiPengguna),
                'riwayat_pesan' => $riwayatPesan,
            ],
        ];
    }

    /**
     * ORMV-1-45: Buka halaman percakapan beserta riwayat pesan dan tandai pesan lawan bicara sebagai terbaca.
     */
    public function bukaPercakapan(int $idPercakapan, Pengguna $pengguna): array
    {
        $konteks = $this->resolveKonteksChat($pengguna);
        if (isset($konteks['error'])) {
            return $konteks;
        }

        $percakapan = Percakapan::find($idPercakapan);
        if (! $percakapan) {
            return [
                'error'  => 'Percakapan tidak ditemukan',
                'status' => 404,
            ];
        }

        $sisiPengguna = ChatModel::tentukanSisiPengguna(
            $percakapan,
            $konteks['peran'],
            $konteks['id_organisasi']
        );

        if ($sisiPengguna === null) {
            return [
                'error'  => 'Anda tidak memiliki akses ke percakapan ini',
                'status' => 403,
            ];
        }

        $riwayatPesan = ChatModel::getRiwayatPesan($idPercakapan, $sisiPengguna);

        return [
            'data' => [
                'percakapan'    => $this->formatInfoPercakapan($percakapan, $konteks['peran'], $sisiPengguna),
                'riwayat_pesan' => $riwayatPesan,
            ],
        ];
    }

    /**
     * ORMV-1-45: Validasi isi pesan teks dan simpan ke percakapan.
     */
    public function kirimPesan(int $idPercakapan, Pengguna $pengguna, array $input): array
    {
        $konteks = $this->resolveKonteksChat($pengguna);
        if (isset($konteks['error'])) {
            return $konteks;
        }

        $percakapan = Percakapan::find($idPercakapan);
        if (! $percakapan) {
            return [
                'error'  => 'Percakapan tidak ditemukan',
                'status' => 404,
            ];
        }

        $sisiPengguna = ChatModel::tentukanSisiPengguna(
            $percakapan,
            $konteks['peran'],
            $konteks['id_organisasi']
        );

        if ($sisiPengguna === null) {
            return [
                'error'  => 'Anda tidak memiliki akses ke percakapan ini',
                'status' => 403,
            ];
        }

        $isiMentah = $input['isi'] ?? $input['isi_pesan'] ?? '';
        $isiBersih = is_string($isiMentah) ? trim($isiMentah) : '';

        if ($isiBersih === '') {
            return [
                'error'  => 'Isi pesan tidak boleh kosong',
                'status' => 422,
            ];
        }

        $pesanTersimpan = ChatModel::simpanPesan(
            $idPercakapan,
            (int) $pengguna->id_pengguna,
            $sisiPengguna,
            $isiBersih
        );

        return [
            'data' => [
                'pesan' => $pesanTersimpan,
            ],
        ];
    }
}