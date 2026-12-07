<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdatePasswordRequest;
use App\Http\Requests\UpdateProfilRequest;
use App\Http\Requests\UploadFotoProfilRequest;
use App\Services\ProfilService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Profil Pengguna')]
class ProfilController extends Controller
{
    public function __construct(
        protected ProfilService $profilService,
    ) {}

    /**
     * Lihat profil pengguna.
     *
     * Mendapatkan data profil pengguna yang sedang login (semua peran).
     */
    public function show(Request $request): JsonResponse
    {
        $profil = $this->profilService->getProfileData($request->user());

        return response()->json([
            'success' => true,
            'message' => 'Data profil berhasil diambil',
            'data'    => $profil,
        ]);
    }

    /**
     * Perbarui data profil.
     *
     * Memperbarui nama, username, NIM, dan nomor WhatsApp pengguna saat ini.
     */
    public function submitProfileUpdate(UpdateProfilRequest $request): JsonResponse
    {
        $profil = $this->profilService->saveProfileChanges(
            $request->user(),
            $request->validated(),
        );

        return response()->json([
            'success' => true,
            'message' => 'Data Berhasil Diperbarui',
            'data'    => $profil,
        ]);
    }

    /**
     * Ubah kata sandi.
     *
     * Mengubah kata sandi pengguna saat ini dan mencabut token login di perangkat lain.
     */
    public function updatePassword(UpdatePasswordRequest $request): JsonResponse
    {
        $this->profilService->saveNewPassword(
            $request->user(),
            $request->validated(),
        );

        return response()->json([
            'success' => true,
            'message' => 'Password Berhasil Diubah',
        ]);
    }

    /**
     * Unggah foto profil.
     *
     * Mengunggah dan mengganti foto profil akun (JPG, JPEG, PNG max 2MB).
     */
    public function submitProfilePhoto(UploadFotoProfilRequest $request): JsonResponse
    {
        $result = $this->profilService->saveProfilePhoto(
            $request->user(),
            $request->file('foto'),
        );

        return response()->json([
            'success' => true,
            'message' => 'Foto Profil Berhasil Diubah',
            'data'    => $result,
        ]);
    }
}
