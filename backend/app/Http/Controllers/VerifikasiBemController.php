<?php

namespace App\Http\Controllers;

use App\Http\Requests\TolakRegistrasiRequest;
use App\Services\VerifikasiBemService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

#[Group('Verifikasi Registrasi & Keanggotaan')]
class VerifikasiBemController extends Controller
{
    public function __construct(
        protected VerifikasiBemService $verifikasiBemService,
    ) {}

    /**
     * Daftar pendaftaran BEM.
     *
     * Mengambil daftar pendaftaran BEM untuk verifikasi.
     */
    public function getPendingBEMRegistrations(): JsonResponse
    {
        $pendaftaran = $this->verifikasiBemService->getPendingRegistrations();

        return response()->json([
            'success' => true,
            'message' => 'Daftar pendaftaran BEM berhasil diambil',
            'data'    => [
                'pendaftaran' => $pendaftaran,
            ],
        ]);
    }

    /**
     * Detail pendaftaran BEM.
     *
     * Mengambil detail pendaftaran BEM berdasarkan ID.
     */
    public function getRegistrationDetails(int $id): JsonResponse
    {
        $result = $this->verifikasiBemService->getRegistrationDetails($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail pendaftaran BEM berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Ambil dokumen pendaftaran BEM.
     *
     * Mengambil file dokumen pendaftaran BEM berdasarkan jenis (`foto_ktm`, `sk_organisasi`, `sk_kepengurusan`).
     */
    public function dokumen(int $id, string $jenis): StreamedResponse|JsonResponse
    {
        $result = $this->verifikasiBemService->ambilDokumen($id, $jenis);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        $disk = Storage::disk('local');

        if (! $disk->exists($result['path'])) {
            return response()->json([
                'success' => false,
                'message' => 'File dokumen tidak ditemukan',
            ], 404);
        }

        return $disk->response($result['path']);
    }

    /**
     * Setujui pendaftaran BEM.
     *
     * Menyetujui pendaftaran BEM berdasarkan ID.
     */
    public function approveBEM(int $id, Request $request): JsonResponse
    {
        $result = $this->verifikasiBemService->approveRegistration($id, $request->user()->id_pengguna);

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
     * Tolak pendaftaran BEM.
     *
     * Menolak pendaftaran BEM berdasarkan ID dengan alasan.
     */
    public function rejectBEM(int $id, TolakRegistrasiRequest $request): JsonResponse
    {
        $result = $this->verifikasiBemService->rejectRegistration(
            $id,
            $request->validated()['alasan'],
            $request->user()->id_pengguna,
            $request->getDokumenDitolak(),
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
}
