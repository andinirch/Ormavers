<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegistrasiBemRequest;
use App\Services\RegistrasiBemService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Autentikasi & Registrasi')]
class RegistrasiBemController extends Controller
{
    public function __construct(
        protected RegistrasiBemService $registrasiBemService,
    ) {}

    /**
     * Pendaftaran Akun BEM.
     *
     * Mendaftarkan organisasi BEM baru beserta akun penanggung jawab dan berkas pendukung (KTM JPG max 1MB, SK PDF max 2MB).
     */
    public function submitRegistration(RegistrasiBemRequest $request): JsonResponse
    {
        $data = $request->validated();

        $files = [
            'foto_ktm'        => $request->file('foto_ktm'),
            'sk_organisasi'   => $request->file('sk_organisasi'),
            'sk_kepengurusan' => $request->file('sk_kepengurusan'),
        ];

        $pendaftaran = $this->registrasiBemService->saveRegistration($data, $files);

        return response()->json([
            'success' => true,
            'message' => 'Registrasi BEM berhasil dikirim',
            'data'    => [
                'pendaftaran' => $pendaftaran,
            ],
        ], 201);
    }
}
