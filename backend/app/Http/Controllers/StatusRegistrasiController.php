<?php

namespace App\Http\Controllers;

use App\Http\Requests\ResubmitSkRequest;
use App\Services\LogAktivitasService;
use App\Services\StatusRegistrasiService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Autentikasi & Registrasi')]
class StatusRegistrasiController extends Controller
{
    public function __construct(
        protected StatusRegistrasiService $statusRegistrasiService,
        protected LogAktivitasService $logAktivitasService,
    ) {}

    /**
     * Cek status registrasi akun.
     *
     * Mendapatkan status verifikasi pendaftaran akun organisasi (BEM / HMJ / UKM) atau anggota yang sedang dalam status menunggu atau ditolak.
     */
    public function getRegistrationStatus(Request $request): JsonResponse
    {
        $result = $this->statusRegistrasiService->getApplicantRegistration($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Status registrasi berhasil diambil',
            'data'    => $result,
        ]);
    }

    /**
     * Unggah ulang dokumen SK registrasi yang ditolak.
     *
     * Mengunggah ulang berkas dokumen SK / kepengurusan / KTM bagi organisasi yang pendaftarannya berstatus ditolak.
     */
    public function submitNewDocument(ResubmitSkRequest $request): JsonResponse
    {
        $idPelaku = $request->user()->id_pengguna;

        $files = [
            'foto_ktm'        => $request->file('foto_ktm'),
            'sk_organisasi'   => $request->file('sk_organisasi'),
            'sk_kepengurusan' => $request->file('sk_kepengurusan'),
        ];

        $result = $this->statusRegistrasiService->saveReplacementDocument(
            $request->user(),
            $files,
            $idPelaku,
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Dokumen SK Berhasil Diperbarui',
            'data'    => $result,
        ]);
    }
}
