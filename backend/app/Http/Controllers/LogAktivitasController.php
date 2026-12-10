<?php

namespace App\Http\Controllers;

use App\Http\Requests\DaftarLogAktivitasRequest;
use App\Services\LogAktivitasQueryService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Super Admin & Admin Panel')]
class LogAktivitasController extends Controller
{
    public function __construct(
        protected LogAktivitasQueryService $logQueryService,
    ) {}

    /**
     * Daftar log aktivitas.
     *
     * Mengambil daftar log aktivitas admin dan organisasi dengan berbagai filter.
     */
    public function index(DaftarLogAktivitasRequest $request): JsonResponse
    {
        $result = $this->logQueryService->daftarAktivitas($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Daftar aktivitas berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Pilihan filter log aktivitas.
     *
     * Mengambil daftar opsi filter untuk log aktivitas.
     */
    public function getActivityLogFilterOptions(): JsonResponse
    {
        $result = $this->logQueryService->filterOptions();

        return response()->json([
            'success' => true,
            'message' => 'Pilihan filter aktivitas berhasil diambil',
            'data'    => $result,
        ]);
    }
}
