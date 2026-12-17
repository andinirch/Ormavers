<?php

namespace App\Services;

use App\Models\Keanggotaan;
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
     * Tahap 2a: Verifikasi identitas untuk peran anggota (NIM & username organisasi terverifikasi).
     */
    public function verifikasiAnggota(string $username, string $nim, string $usernameOrganisasi): array
    {
        $pengguna = Pengguna::query()
            ->with('profilAnggota')
            ->where('username', trim($username))
            ->where('peran', 'anggota')
            ->first();

        $pesanGagal = 'Kombinasi data verifikasi (NIM dan username organisasi) tidak sesuai.';

        if (! $pengguna || strtolower((string) $pengguna->status_akun) !== 'aktif') {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        $nimTersimpan = strtolower(trim((string) $pengguna->profilAnggota?->nim));
        $nimInput     = strtolower(trim($nim));

        if ($nimTersimpan === '' || $nimInput === '' || ! hash_equals($nimTersimpan, $nimInput)) {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        $keanggotaanCocok = Keanggotaan::query()
            ->join('organisasi', 'organisasi.id_organisasi', '=', 'keanggotaan.id_organisasi')
            ->join('pengguna as akun_org', 'akun_org.id_pengguna', '=', 'organisasi.id_akun_organisasi')
            ->where('keanggotaan.id_pengguna', $pengguna->id_pengguna)
            ->where('keanggotaan.status_keanggotaan', 'disetujui')
            ->where('akun_org.username', trim($usernameOrganisasi))
            ->exists();

        if (! $keanggotaanCocok) {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        return ['data' => $this->buatTokenReset($pengguna)];
    }

    /**
     * Tahap 2b: Verifikasi identitas untuk akun organisasi (NIM & nomor WhatsApp PJ).
     */
    public function verifikasiOrganisasi(string $username, string $nim, string $nomorWhatsapp): array
    {
        $pengguna = Pengguna::query()
            ->with('profilAnggota')
            ->where('username', trim($username))
            ->where('peran', 'akun_organisasi')
            ->first();

        $pesanGagal = 'Kombinasi data verifikasi (NIM dan nomor WhatsApp penanggung jawab) tidak sesuai.';

        if (! $pengguna || strtolower((string) $pengguna->status_akun) !== 'aktif') {
            return ['error' => $pesanGagal, 'status' => 422];
        }

        $nimTersimpan = strtolower(trim((string) $pengguna->profilAnggota?->nim));
        $nimInput     = strtolower(trim($nim));
        $waTersimpan  = $this->normalisasiNomorWa((string) $pengguna->profilAnggota?->nomor_whatsapp);
        $waInput      = $this->normalisasiNomorWa($nomorWhatsapp);

        $nimCocok = $nimTersimpan !== '' && $nimInput !== '' && hash_equals($nimTersimpan, $nimInput);
        $waCocok  = $waTersimpan !== '' && $waInput !== '' && hash_equals($waTersimpan, $waInput);

        if (! $nimCocok || ! $waCocok) {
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

    private function normalisasiNomorWa(string $nomor): string
    {
        $digits = preg_replace('/\D+/', '', $nomor) ?? '';

        if (str_starts_with($digits, '62')) {
            $digits = '0' . substr($digits, 2);
        } elseif (str_starts_with($digits, '8')) {
            $digits = '0' . $digits;
        }

        return $digits;
    }
}