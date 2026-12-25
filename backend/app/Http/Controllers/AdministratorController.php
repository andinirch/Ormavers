<?php

namespace App\Http\Controllers;

use App\Http\Requests\TambahAdministratorRequest;
use App\Http\Requests\UbahStatusAdministratorRequest;
use App\Services\AdministratorService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Super Admin & Admin Panel')]
class AdministratorController extends Controller
{
    public function __construct(
        protected AdministratorService $administratorService,
    ) {}

    /**
     * Daftar administrator.
     *
     * Mengambil daftar seluruh administrator.
     */
    public function index(): JsonResponse
    {
        $administrators = $this->administratorService->getAdministratorList();

        return response()->json([
            'success' => true,
            'message' => 'Daftar Administrator berhasil diambil',
            'data'    => [
                'administrators' => $administrators,
            ],
        ]);
    }

    public function users(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Daftar seluruh pengguna berhasil diambil',
            'data' => [
                'users' => $this->administratorService->daftarSemuaPengguna(),
            ],
        ]);
    }

    /**
     * Tambah administrator.
     *
     * Menambahkan akun administrator baru.
     */
    public function createAdministrator(TambahAdministratorRequest $request): JsonResponse
    {
        $administrator = $this->administratorService->saveAdministrator(
            $request->validated(),
            $request->user()->id_pengguna,
        );

        return response()->json([
            'success' => true,
            'message' => 'Akun Administrator Berhasil Ditambahkan',
            'data'    => [
                'administrator' => $administrator,
            ],
        ], 201);
    }

    /**
     * Nonaktifkan administrator.
     *
     * Menonaktifkan akun administrator berdasarkan ID.
     */
    public function deactivateAdministrator(int $id, Request $request): JsonResponse
    {
        $result = $this->administratorService->updateAdministratorStatus(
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
            'message' => 'Akun Administrator Berhasil Dinonaktifkan',
            'data'    => [
                'administrator' => $result['administrator'],
            ],
        ]);
    }

    /**
     * Ubah status administrator.
     *
     * Mengubah status akun administrator (aktif/nonaktif).
     */
    public function ubahStatus(
        int $id,
        UbahStatusAdministratorRequest $request
    ): JsonResponse {
        $statusBaru = $request->validated()['status_akun'];

        $result = $this->administratorService->ubahStatusAdministrator(
            $id,
            $statusBaru,
            $request->user()->id_pengguna,
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        $message = $statusBaru === 'aktif'
            ? 'Akun Administrator Berhasil Diaktifkan'
            : 'Akun Administrator Berhasil Dinonaktifkan';

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => [
                'administrator' => $result['administrator'],
            ],
        ]);
    }
}
