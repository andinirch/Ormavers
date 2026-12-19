<?php

namespace App\Services;

use App\Models\Pengguna;
use App\Models\SanksiAkun;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class AuthService
{
    public function __construct(
        protected LogAktivitasService $logAktivitasService,
    ) {}

    /**
     * Proses login: cari pengguna, verifikasi password, cek boleh login.
     *
     * @return array{token: string, pengguna: array}
     */
    public function login(string $username, string $password, ?string $ip = null): array
    {
        $pengguna = Pengguna::where('username', $username)->first();

        if (! $pengguna || ! Hash::check($password, $pengguna->kata_sandi)) {
            return ['error' => 'Username atau password salah', 'status' => 401];
        }

        $this->bolehLogin($pengguna);

        // Jika status menunggu atau ditolak, berikan akses terbatas
        if (in_array($pengguna->status_akun, ['menunggu', 'ditolak'], true)) {
            $token = $pengguna->createToken('auth_token', ['status-registrasi'])->plainTextToken;

            $this->logAktivitasService->catat(
                $pengguna->id_pengguna,
                'login',
                "Berhasil masuk dengan akses terbatas dari IP {$ip}"
            );

            return [
                'token'          => $token,
                'akses_terbatas' => true,
                'message'        => 'Login terbatas: hanya dapat melihat status registrasi',
                'pengguna'       => $this->dataPengguna($pengguna),
                'roles'          => $this->dataSpatie($pengguna)['roles'],
                'permissions'    => [],
            ];
        }

        $token = $pengguna->createToken('auth_token', ['*'])->plainTextToken;

        $this->logAktivitasService->catat(
            $pengguna->id_pengguna,
            'login',
            "Berhasil masuk ke sistem dari IP {$ip}"
        );

        return [
            'token'       => $token,
            'pengguna'    => $this->dataPengguna($pengguna),
            'roles'       => $this->dataSpatie($pengguna)['roles'],
            'permissions' => $this->dataSpatie($pengguna)['permissions'],
        ];
    }

    /**
     * Cek apakah akun boleh login berdasarkan status_akun.
     *
     * @throws AccessDeniedHttpException
     */
    public function bolehLogin(Pengguna $pengguna): bool
    {
        if ($pengguna->status_akun === 'ditangguhkan') {
            $penangguhan = SanksiAkun::cekAtauSelesaikanPenangguhan($pengguna);
            if ($pengguna->status_akun === 'aktif') {
                return true;
            }

            $pesan = $penangguhan?->berlaku_sampai
                ? 'Akun ditangguhkan sementara hingga ' . $penangguhan->berlaku_sampai->format('d-m-Y H:i')
                : 'Akun ditangguhkan';

            throw new AccessDeniedHttpException($pesan);
        }

        if (in_array($pengguna->status_akun, ['aktif', 'menunggu', 'ditolak'], true)) {
            return true;
        }

        $pesan = match ($pengguna->status_akun) {
            'nonaktif', 'dinonaktifkan' => 'Akun dinonaktifkan',
            default                     => 'Akun tidak dapat digunakan',
        };

        throw new AccessDeniedHttpException($pesan);
    }

    /**
     * Logout: hapus token yang sedang dipakai.
     */
    public function logout(Pengguna $pengguna): void
    {
        $pengguna->currentAccessToken()->delete();

        $this->logAktivitasService->catat(
            $pengguna->id_pengguna,
            'logout',
            'Keluar dari sistem'
        );
    }

    /**
     * Format data pengguna untuk response.
     */
    /**
     * Reset flag wajib_pernyataan setelah pengguna menyetujui pernyataan kepatuhan.
     */
    public function setujuiPernyataan(Pengguna $pengguna): array
    {
        if (! $pengguna->wajib_pernyataan) {
            return [
                'message'  => 'Tidak ada pernyataan kepatuhan yang perlu disetujui',
                'pengguna' => $this->dataPengguna($pengguna),
            ];
        }

        $pengguna->update([
            'wajib_pernyataan' => false,
        ]);

        $this->logAktivitasService->catat(
            $pengguna->id_pengguna,
            'kepatuhan',
            'Menyetujui pernyataan kepatuhan pasca sanksi'
        );

        return [
            'message'  => 'Pernyataan kepatuhan berhasil disetujui',
            'pengguna' => $this->dataPengguna($pengguna->fresh()),
        ];
    }

    public function dataPengguna(Pengguna $pengguna): array
    {
        $pengguna->loadMissing('profilAnggota');

        $wajibPernyataan  = (bool) $pengguna->wajib_pernyataan;
        $pernyataanSanksi = null;

        if ($wajibPernyataan) {
            $sanksi = SanksiAkun::query()
                ->whereHas('organisasi', function ($query) use ($pengguna) {
                    $query->where('id_akun_organisasi', $pengguna->id_pengguna);
                })
                ->whereIn('tingkat_sanksi', [SanksiAkun::TINGKAT_RENDAH, SanksiAkun::TINGKAT_TINGGI])
                ->orderByDesc('dibuat_pada')
                ->orderByDesc('id_sanksi')
                ->first(['id_sanksi', 'tingkat_sanksi', 'bentuk_sanksi', 'keterangan', 'status_sanksi', 'dibuat_pada']);

            if ($sanksi) {
                $pernyataanSanksi = [
                    'id_sanksi'      => $sanksi->id_sanksi,
                    'tingkat_sanksi' => $sanksi->tingkat_sanksi,
                    'bentuk_sanksi'  => $sanksi->bentuk_sanksi,
                    'keterangan'     => $sanksi->keterangan,
                    'status_sanksi'  => $sanksi->status_sanksi,
                    'dibuat_pada'    => $sanksi->dibuat_pada,
                ];
            }
        }

        $fotoProfil = $pengguna->profilAnggota?->foto_profil;

        return [
            'id_pengguna'       => $pengguna->id_pengguna,
            'nama'              => $pengguna->nama,
            'username'          => $pengguna->username,
            'peran'             => $pengguna->peran,
            'status_akun'       => $pengguna->status_akun,
            'foto_profil'       => $fotoProfil,
            'foto_profil_url'   => $fotoProfil ? Storage::disk('public')->url($fotoProfil) : null,
            'wajib_pernyataan'  => $wajibPernyataan,
            'pernyataan_sanksi' => $pernyataanSanksi,
        ];
    }

    /**
     * Data role dan permission Spatie untuk response.
     */
    public function dataSpatie(Pengguna $pengguna): array
    {
        return [
            'roles'       => $pengguna->getRoleNames(),
            'permissions' => $pengguna->getAllPermissions()->pluck('name')->values(),
        ];
    }
}
