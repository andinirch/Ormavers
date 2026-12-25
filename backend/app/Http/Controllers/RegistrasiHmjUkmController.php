<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegistrasiHmjUkmRequest;
use App\Services\RegistrasiHmjUkmService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Autentikasi & Registrasi')]
class RegistrasiHmjUkmController extends Controller
{
    public function __construct(
        protected RegistrasiHmjUkmService $registrasiHmjUkmService,
    ) {}

    /**
     * Pendaftaran Akun HMJ atau UKM.
     *
     * Mendaftarkan organisasi HMJ atau UKM baru di universitas yang telah memiliki BEM aktif, beserta akun penanggung jawab dan berkas pendukung.
     */
    public function registerHMJUKM(RegistrasiHmjUkmRequest $request): JsonResponse
    {
        $data = $request->validated();

        $files = [
            'foto_ktm'        => $request->file('foto_ktm'),
            'sk_organisasi'   => $request->file('sk_organisasi'),
            'sk_kepengurusan' => $request->file('sk_kepengurusan'),
        ];

        $pendaftaran = $this->registrasiHmjUkmService->createRegistration($data, $files);

        $jenisLabel = strtoupper($pendaftaran['jenis_organisasi']);

        return response()->json([
            'success' => true,
            'message' => "Registrasi {$jenisLabel} berhasil dikirim",
            'data'    => [
                'pendaftaran' => $pendaftaran,
            ],
        ], 201);
    }
}
