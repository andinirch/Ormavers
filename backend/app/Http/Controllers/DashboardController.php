<?php

namespace App\Http\Controllers;

use App\Services\DashboardService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Dashboard')]
class DashboardController extends Controller
{
    public function __construct(
        protected DashboardService $dashboardService,
    ) {}

    /**
     * Lihat Dashboard sesuai peran pengguna.
     *
     * Mengembalikan ringkasan dan informasi dashboard untuk Super Admin, Administrator, Akun Organisasi (BEM/HMJ/UKM), atau Anggota.
     */
    public function index(Request $request): JsonResponse
    {
        $result = $this->dashboardService->getDashboard($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data dashboard berhasil diambil',
            'data'    => $result['data'],
        ]);
    }
}