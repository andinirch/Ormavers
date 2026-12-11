<?php

namespace App\Http\Controllers;

use App\Http\Requests\TolakRegistrasiRequest;
use App\Services\VerifikasiHmjUkmService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

#[Group('Verifikasi Registrasi & Keanggotaan')]
class VerifikasiHmjUkmController extends Controller
{
    public function __construct(
        protected VerifikasiHmjUkmService $verifikasiHmjUkmService,
    ) {}

    /**
     * Daftar pendaftaran HMJ/UKM.
     *
     * Mengambil daftar pendaftaran HMJ/UKM untuk verifikasi.
     */
    public function getPendingRegistrations(Request $request): JsonResponse
    {
        $result = $this->verifikasiHmjUkmService->getPendingRegistrations($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar pendaftaran HMJ/UKM berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Detail pendaftaran HMJ/UKM.
     *
     * Mengambil detail pendaftaran HMJ/UKM berdasarkan ID.
     */
    public function getRegistrationDetails(int $id, Request $request): JsonResponse
    {
        $result = $this->verifikasiHmjUkmService->getRegistrationDetails($id, $request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail pendaftaran HMJ/UKM berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Ambil dokumen pendaftaran HMJ/UKM.
     *
     * Mengambil file dokumen pendaftaran HMJ/UKM berdasarkan jenis (`foto_ktm`, `sk_organisasi`, `sk_kepengurusan`).
     */
    public function dokumen(int $id, string $jenis, Request $request): StreamedResponse|JsonResponse
    {
        $result = $this->verifikasiHmjUkmService->ambilDokumen($id, $jenis, $request->user());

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
     * Setujui pendaftaran HMJ/UKM.
     *
     * Menyetujui pendaftaran HMJ/UKM berdasarkan ID.
     */
    public function approveHMJUKM(int $id, Request $request): JsonResponse
    {
        $result = $this->verifikasiHmjUkmService->approveRegistration($id, $request->user(), $request->user()->id_pengguna);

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
     * Tolak pendaftaran HMJ/UKM.
     *
     * Menolak pendaftaran HMJ/UKM berdasarkan ID dengan alasan.
     */
    public function rejectHMJUKM(int $id, TolakRegistrasiRequest $request): JsonResponse
    {
        $result = $this->verifikasiHmjUkmService->rejectRegistration(
            $id,
            $request->validated()['alasan'],
            $request->user(),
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
