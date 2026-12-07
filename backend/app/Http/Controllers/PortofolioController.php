<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePortofolioRequest;
use App\Http\Requests\UpdatePortofolioRequest;
use App\Services\PortofolioService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Identitas, Profil, Portofolio & Kontak Organisasi')]
class PortofolioController extends Controller
{
    public function __construct(
        protected PortofolioService $portofolioService,
    ) {}

    /**
     * Daftar portofolio organisasi.
     *
     * Mengambil daftar portofolio milik organisasi pengguna.
     */
    public function index(Request $request): JsonResponse
    {
        $result = $this->portofolioService->getDaftarPortofolio($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar portofolio berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Detail portofolio.
     *
     * Mengambil detail portofolio berdasarkan ID.
     */
    public function show(Request $request, int|string $id): JsonResponse
    {
        $result = $this->portofolioService->getPortofolioById($request->user(), (int) $id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail portofolio berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Tambah portofolio.
     *
     * Menambahkan portofolio baru ke organisasi.
     */
    public function store(StorePortofolioRequest $request): JsonResponse
    {
        $result = $this->portofolioService->tambahPortofolio(
            $request->user(),
            $request->validated(),
            $request->file('dokumentasi'),
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Portofolio berhasil ditambahkan',
            'data'    => $result['data'],
        ], 201);
    }

    /**
     * Perbarui portofolio.
     *
     * Memperbarui portofolio berdasarkan ID.
     */
    public function update(UpdatePortofolioRequest $request, int|string $id): JsonResponse
    {
        $result = $this->portofolioService->updatePortofolio(
            $request->user(),
            (int) $id,
            $request->validated(),
            $request->file('dokumentasi'),
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Portofolio berhasil diperbarui',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Hapus portofolio.
     *
     * Menghapus portofolio berdasarkan ID.
     */
    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $result = $this->portofolioService->hapusPortofolio($request->user(), (int) $id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Portofolio berhasil dihapus',
            'data'    => $result['data'],
        ]);
    }
}
