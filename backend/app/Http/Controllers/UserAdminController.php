<?php

namespace App\Http\Controllers;

use App\Http\Requests\DaftarUserRequest;
use App\Http\Requests\TambahUserAdminRequest;
use App\Http\Requests\UbahUserAdminRequest;
use App\Services\UserAdminService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Super Admin & Admin Panel')]
class UserAdminController extends Controller
{
    public function __construct(
        protected UserAdminService $userAdminService,
    ) {}

    /**
     * Daftar pengguna (Super Admin).
     *
     * Mengambil daftar pengguna dengan filter peran, status, pencarian, dan paginasi.
     */
    public function index(DaftarUserRequest $request): JsonResponse
    {
        $result = $this->userAdminService->daftarPengguna($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Daftar pengguna berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Tambah akun administrator.
     *
     * Menambahkan akun administrator baru.
     */
    public function store(TambahUserAdminRequest $request): JsonResponse
    {
        $user = $this->userAdminService->tambahAdministrator(
            $request->validated(),
            $request->user()->id_pengguna,
        );

        return response()->json([
            'success' => true,
            'message' => 'Akun Administrator Berhasil Ditambahkan',
            'data'    => [
                'user' => $user,
            ],
        ], 201);
    }

    /**
     * Ubah status akun pengguna.
     *
     * Mengubah status akun pengguna berdasarkan ID.
     */
    public function update(UbahUserAdminRequest $request, int $id): JsonResponse
    {
        $result = $this->userAdminService->ubahPengguna(
            $id,
            $request->validated(),
            $request->user()->id_pengguna,
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Akun Administrator Berhasil Diperbarui',
            'data'    => $result,
        ]);
    }
}
