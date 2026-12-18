<?php

namespace App\Services;

use App\Models\Organisasi;
use App\Models\Pengguna;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class LupaPasswordService
{
    private const PERAN_DIIZINKAN = ['anggota', 'akun_organisasi'];
    private const TTL_RESET_MENIT = 10;
    private const CACHE_PREFIX = 'lupa_password_reset:';

    /**
     * Tahap 1: Periksa keberadaan username dan pastikan peran mendukung pemulihan mandiri.
     */
    public function cekUsername(string $username): array
    {
        $username = trim($username);

        $pengguna = Pengguna::query()
            ->select('id_pengguna', 'username', 'peran', 'status_akun')
            ->where('username', $username)
            ->whereIn('peran', self::PERAN_DIIZINKAN)
            ->first();

        if (! $pengguna) {
            return [
                'error'  => 'Username tidak ditemukan atau tidak didukung untuk pemulihan mandiri.',
                'status' => 422,
            ];
        }

        if (strtolower((string) $pengguna->status_akun) !== 'aktif') {
            return [
                'error'  => 'Akun belum aktif atau tidak dapat melakukan pemulihan kata sandi.',
                'status' => 422,
            ];
        }

        return [
            'data' => [
                'username' => $pengguna->username,
                'peran'    => $pengguna->peran,
            ],
        ];
    }

    /**
     * Tahap 2a: Verifikasi identitas untuk peran anggota (NIM, nama ibu kandung, & nama restoran favorit).
     */
    public function verifikasiAnggota(
        string $username,
        string $nim,
        string $namaIbuKandung,
        string $namaRestoranFavorit,
    ): array {
        $pengguna = Pengguna::query()
            ->with('profilAnggota')
            ->where('username', trim($username))
            ->where('peran', 'anggota')
            ->first();

        $pesanGagal = 'Kombinasi data verifikasi (NIM, nama ibu kandung, dan nama restoran favorit) tidak sesuai.';

        if (! $pengguna || strtolower((string) $pengguna->status_akun) !== 'aktif') {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        $profil = $pengguna->profilAnggota;

        $nimCocok = $this->cocokTeks($profil?->nim, $nim);
        $ibuCocok = $this->cocokTeks($profil?->nama_ibu_kandung, $namaIbuKandung);
        $restoranCocok = $this->cocokTeks($profil?->nama_restoran_favorit, $namaRestoranFavorit);

        if (! $nimCocok || ! $ibuCocok || ! $restoranCocok) {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        return ['data' => $this->buatTokenReset($pengguna)];
    }

    /**
     * Tahap 2b: Verifikasi identitas untuk akun organisasi (BEM / HMJ / UKM): NIM PJ, tahun berdiri, & nama restoran favorit.
     */
    public function verifikasiOrganisasi(
        string $username,
        string $nim,
        int $tahunBerdiri,
        string $namaRestoranFavorit,
    ): array {
        $pengguna = Pengguna::query()
            ->with('profilAnggota')
            ->where('username', trim($username))
            ->where('peran', 'akun_organisasi')
            ->first();

        $pesanGagal = 'Kombinasi data verifikasi (NIM penanggung jawab, tahun berdiri organisasi, dan nama restoran favorit) tidak sesuai.';

        if (! $pengguna || strtolower((string) $pengguna->status_akun) !== 'aktif') {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        $profil = $pengguna->profilAnggota;
        $organisasi = Organisasi::query()
            ->where('id_akun_organisasi', $pengguna->id_pengguna)
            ->first();

        $nimCocok = $this->cocokTeks($profil?->nim, $nim);
        $tahunTersimpan = $organisasi?->tahun_berdiri !== null ? (string) $organisasi->tahun_berdiri : '';
        $tahunInput = trim((string) $tahunBerdiri);
        $tahunCocok = $tahunTersimpan !== '' && $tahunInput !== '' && hash_equals($tahunTersimpan, $tahunInput);
        $restoranCocok = $this->cocokTeks($profil?->nama_restoran_favorit, $namaRestoranFavorit);

        if (! $nimCocok || ! $tahunCocok || ! $restoranCocok) {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        return ['data' => $this->buatTokenReset($pengguna)];
    }

    /**
     * Tahap 3: Simpan kata sandi baru menggunakan reset_token sekali pakai.
     */
    public function resetPassword(string $resetToken, string $passwordBaru): array
    {
        $cacheKey = $this->cacheKey($resetToken);
        $payload  = Cache::get($cacheKey);

        if (! is_array($payload) || empty($payload['id_pengguna'])) {
            return [
                'error'  => 'Sesi reset password tidak valid atau sudah kedaluwarsa. Silakan ulangi verifikasi.',
                'status' => 422,
            ];
        }

        $pengguna = Pengguna::query()
            ->where('id_pengguna', (int) $payload['id_pengguna'])
            ->whereIn('peran', self::PERAN_DIIZINKAN)
            ->first();

        if (! $pengguna || strtolower((string) $pengguna->status_akun) !== 'aktif') {
            Cache::forget($cacheKey);

            return [
                'error'  => 'Akun tidak ditemukan atau sudah tidak aktif.',
                'status' => 422,
            ];
        }

        DB::transaction(function () use ($pengguna, $passwordBaru) {
            // Kolom kata_sandi sudah memiliki cast 'hashed' pada model Pengguna
            $pengguna->kata_sandi = $passwordBaru;
            $pengguna->save();

            // Cabut sesi login lama agar pengguna wajib login ulang dengan password baru
            $pengguna->tokens()->delete();
        });

        Cache::forget($cacheKey);

        return [
            'message' => 'Password berhasil diperbarui. Silakan login kembali dengan password baru.',
        ];
    }

    private function buatTokenReset(Pengguna $pengguna): array
    {
        $plainToken = Str::random(64);
        $expiresAt  = now()->addMinutes(self::TTL_RESET_MENIT);

        Cache::put(
            $this->cacheKey($plainToken),
            [
                'id_pengguna' => $pengguna->id_pengguna,
                'username'    => $pengguna->username,
            ],
            $expiresAt,
        );

        return [
            'reset_token' => $plainToken,
            'expires_in'  => self::TTL_RESET_MENIT * 60,
        ];
    }

    private function cacheKey(string $plainToken): string
    {
        return self::CACHE_PREFIX . hash('sha256', $plainToken);
    }

    private function cocokTeks(?string $tersimpan, string $input): bool
    {
        $a = $this->normalisasiTeks((string) $tersimpan);
        $b = $this->normalisasiTeks($input);

        return $a !== '' && $b !== '' && hash_equals($a, $b);
    }

    private function normalisasiTeks(string $nilai): string
    {
        return preg_replace('/\s+/', ' ', mb_strtolower(trim($nilai))) ?? '';
    }
}
