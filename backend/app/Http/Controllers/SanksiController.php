<?php

namespace App\Http\Controllers;

use App\Services\SanksiService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Sanksi Akun')]
class SanksiController extends Controller
{
    public function __construct(
        protected SanksiService $sanksiService,
    ) {}

    /**
     * Form pemberian sanksi akun (Administrator).
     *
     * Menampilkan riwayat pelanggaran organisasi terlapor dan jumlah pelapor berdasarkan kasus laporan.
     */
    public function formSanksi(int $id): JsonResponse
    {
        $result = $this->sanksiService->formSanksi($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data formulir sanksi berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Beri sanksi akun organisasi (Administrator).
     *
     * Memvalidasi data sanksi, memeriksa ambang batas pelapor, menerapkan sanksi berjenjang, menyimpan riwayat pelanggaran, mengirim notifikasi moderasi, dan mencatat log aktivitas.
     */
    public function beriSanksi(Request $request, int $id): JsonResponse
    {
        $result = $this->sanksiService->beriSanksi(
            $id,
            $request->only(['tingkat', 'bentuk', 'fitur', 'jangka_waktu', 'keterangan']),
            $request->user()
        );

        if (isset($result['error'])) {
            $response = [
                'success' => false,
                'message' => $result['error'],
            ];

            if (isset($result['meta'])) {
                $response['data'] = $result['meta'];
            }

            return response()->json($response, $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Sanksi berhasil diberikan',
            'data'    => $result['data'],
        ], 201);
    }
}