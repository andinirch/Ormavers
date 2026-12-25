<?php

namespace App\Http\Controllers;

use App\Http\Requests\CekUsernameLupaPasswordRequest;
use App\Http\Requests\ResetPasswordLupaPasswordRequest;
use App\Http\Requests\VerifikasiAnggotaLupaPasswordRequest;
use App\Http\Requests\VerifikasiOrganisasiLupaPasswordRequest;
use App\Services\LupaPasswordService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Autentikasi & Registrasi')]
class LupaPasswordController extends Controller
{
    public function __construct(
        protected LupaPasswordService $lupaPasswordService,
    ) {}

    /**
     * Cek username untuk lupa password (ORMV-1-46 Tahap 1).
     *
     * Memastikan username terdaftar dengan peran anggota atau akun_organisasi dan dalam status aktif.
     */
    public function cekUsername(CekUsernameLupaPasswordRequest $request): JsonResponse
    {
        $result = $this->lupaPasswordService->cekUsername($request->input('username'));

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Username ditemukan',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Verifikasi identitas Anggota (ORMV-1-46 Tahap 2a).
     *
     * Mencocokkan username, NIM, nama ibu kandung, dan nama restoran favorit.
     */
    public function verifikasiAnggota(VerifikasiAnggotaLupaPasswordRequest $request): JsonResponse
    {
        $result = $this->lupaPasswordService->verifikasiAnggota(
            $request->input('username'),
            $request->input('nim'),
            $request->input('nama_ibu_kandung'),
            $request->input('nama_restoran_favorit'),
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Verifikasi identitas anggota berhasil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Verifikasi identitas Akun Organisasi (ORMV-1-46 Tahap 2b).
     *
     * Mencocokkan username, NIM penanggung jawab, tahun berdiri organisasi, dan nama restoran favorit (untuk akun BEM, HMJ, dan UKM).
     */
    public function verifikasiOrganisasi(VerifikasiOrganisasiLupaPasswordRequest $request): JsonResponse
    {
        $result = $this->lupaPasswordService->verifikasiOrganisasi(
            $request->input('username'),
            $request->input('nim'),
            (int) $request->input('tahun_berdiri'),
            $request->input('nama_restoran_favorit'),
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Verifikasi identitas organisasi berhasil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Reset password menggunakan token sementara (ORMV-1-46 Tahap 3).
     *
     * Memperbarui kata sandi dalam bentuk hash dan mencabut token sesi login lama.
     */
    public function resetPassword(ResetPasswordLupaPasswordRequest $request): JsonResponse
    {
        $result = $this->lupaPasswordService->resetPassword(
            $request->input('reset_token'),
            $request->input('password_baru'),
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['message'],
        ]);
    }
}
