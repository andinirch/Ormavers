<?php

namespace App\Http\Controllers;

use App\Models\Universitas;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Master Data & Publik')]
class UniversitasController extends Controller
{
    /**
     * Daftar universitas publik.
     *
     * Mendapatkan daftar seluruh universitas dengan status aktif.
     */
    public function index(): JsonResponse
    {
        $universitas = Universitas::orderBy('nama_universitas', 'asc')
            ->get(['id_universitas', 'nama_universitas', 'logo']);

        return response()->json([
            'success' => true,
            'message' => 'Daftar universitas berhasil diambil',
            'data'    => [
                'universitas' => $universitas,
            ],
        ]);
    }
}
