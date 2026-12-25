<?php

namespace App\Http\Controllers;

use App\Services\PencarianProfilOrganisasiService;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Direktori & Pencarian Organisasi')]
class PencarianProfilOrganisasiController extends Controller
{
    public function __construct(
        protected PencarianProfilOrganisasiService $pencarianProfilService,
    ) {}

    /**
     * Cari dan filter organisasi.
     *
     * Mencari dan memfilter daftar organisasi aktif berdasarkan keyword, universitas, jenis, atau bidang.
     */
    #[QueryParameter('keyword', description: 'Kata kunci pencarian', type: 'string')]
    #[QueryParameter('id_universitas', description: 'Filter berdasarkan ID universitas', type: 'int')]
    #[QueryParameter('jenis_organisasi', description: 'Filter jenis organisasi (bem, hmj, ukm)', type: 'string')]
    #[QueryParameter('id_bidang', description: 'Filter berdasarkan bidang organisasi', type: 'int')]
    public function searchAndFilter(Request $request): JsonResponse
    {
        $filters = $request->only(['keyword', 'id_universitas', 'jenis_organisasi', 'id_bidang']);

        $result = $this->pencarianProfilService->searchAndFilter($filters);

        return response()->json([
            'success' => $result['success'],
            'message' => $result['message'],
            'data'    => $result['data'],
        ], $result['status']);
    }

    /**
     * Lihat profil organisasi.
     *
     * Melihat profil lengkap organisasi (deskripsi, portofolio, kontak) berdasarkan ID organisasi.
     */
    public function show(int|string $id_organisasi): JsonResponse
    {
        $result = $this->pencarianProfilService->getProfilOrganisasi((int) $id_organisasi);

        if (! $result['success']) {
            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['message'],
            'data'    => $result['data'],
        ], $result['status']);
    }
}
