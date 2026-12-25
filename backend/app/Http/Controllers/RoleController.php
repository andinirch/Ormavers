<?php

namespace App\Http\Controllers;

use App\Http\Requests\SimpanRoleRequest;
use App\Services\RoleService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Super Admin & Admin Panel')]
class RoleController extends Controller
{
    public function __construct(
        protected RoleService $roleService,
    ) {}

    /**
     * Daftar permission.
     *
     * Mengambil seluruh daftar permission yang tersedia.
     */
    public function permissions(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Daftar permission berhasil diambil',
            'data'    => [
                'permissions' => $this->roleService->daftarPermission(),
            ],
        ]);
    }

    /**
     * Daftar role.
     *
     * Mengambil daftar role yang tersedia beserta permissions.
     */
    public function index(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Daftar role berhasil diambil',
            'data'    => [
                'roles' => $this->roleService->daftarRole(),
            ],
        ]);
    }

    /**
     * Detail role.
     *
     * Mengambil detail role berdasarkan ID.
     */
    public function show(int $id): JsonResponse
    {
        $result = $this->roleService->detailRole($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail role berhasil diambil',
            'data'    => [
                'role' => $result,
            ],
        ]);
    }

    /**
     * Tambah role.
     *
     * Menambahkan role baru beserta permissions terkait.
     */
    public function store(SimpanRoleRequest $request): JsonResponse
    {
        $result = $this->roleService->buatRole(
            $request->validated(),
            $request->user()->id_pengguna,
        );

        return response()->json([
            'success' => true,
            'message' => 'Role berhasil dibuat',
            'data'    => [
                'role' => $result,
            ],
        ], 201);
    }

    /**
     * Perbarui role.
     *
     * Memperbarui role dan permissions berdasarkan ID.
     */
    public function update(SimpanRoleRequest $request, int $id): JsonResponse
    {
        $result = $this->roleService->ubahRole(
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
            'message' => 'Role berhasil diperbarui',
            'data'    => [
                'role' => $result,
            ],
        ]);
    }

    /**
     * Hapus role.
     *
     * Menghapus role berdasarkan ID.
     */
    public function destroy(int $id, Request $request): JsonResponse
    {
        $result = $this->roleService->hapusRole(
            $id,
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
            'message' => $result['message'],
        ]);
    }

    /**
     * Ringkasan dashboard admin panel.
     *
     * Mengambil data ringkasan dashboard untuk admin panel.
     */
    public function ringkasan(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Ringkasan dashboard berhasil diambil',
            'data'    => $this->roleService->ringkasan(),
        ]);
    }
}
