<?php

namespace App\Http\Controllers;

use App\Http\Requests\RejectMemberRequest;
use App\Services\OrgMemberRequestService;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

#[Group('Verifikasi Registrasi & Keanggotaan')]
class VerifikasiAnggotaController extends Controller
{
    public function __construct(
        protected OrgMemberRequestService $memberRequestService,
    ) {}

    /**
     * Daftar permintaan keanggotaan.
     *
     * Mengambil daftar permintaan keanggotaan organisasi.
     */
    #[QueryParameter('page', description: 'Nomor halaman', type: 'int', default: 1, example: 1)]
    #[QueryParameter('per_page', description: 'Jumlah data per halaman', type: 'int', default: 10, example: 10)]
    public function getMemberRequests(Request $request): JsonResponse
    {
        $page = (int) $request->input('page', 1);
        $perPage = (int) $request->input('per_page', 10);

        $result = $this->memberRequestService->getPendingRequests($request->user(), $page, $perPage);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar permintaan keanggotaan berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Detail permintaan keanggotaan.
     *
     * Mengambil detail permintaan keanggotaan berdasarkan ID.
     */
    public function getMemberDetails(int $id, Request $request): JsonResponse
    {
        $result = $this->memberRequestService->getApplicantDetails($id, $request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail permintaan keanggotaan berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Ambil dokumen KTM anggota.
     *
     * Mengambil file dokumen KTM dari permintaan keanggotaan.
     */
    public function dokumenKtm(int $id, Request $request): StreamedResponse|JsonResponse
    {
        $result = $this->memberRequestService->ambilKtmPath($id, $request->user());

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
     * Setujui permintaan keanggotaan.
     *
     * Menyetujui permintaan keanggotaan berdasarkan ID.
     */
    public function approveMember(int $id, Request $request): JsonResponse
    {
        $result = $this->memberRequestService->approveRequest(
            $id,
            $request->user(),
            $request->user()->id_pengguna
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
     * Tolak permintaan keanggotaan.
     *
     * Menolak permintaan keanggotaan berdasarkan ID dengan alasan.
     */
    public function rejectMember(int $id, RejectMemberRequest $request): JsonResponse
    {
        $result = $this->memberRequestService->rejectRequest(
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
