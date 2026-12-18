<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Services\AuthService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Autentikasi & Registrasi')]
class AuthController extends Controller
{
    public function __construct(
        protected AuthService $authService,
    ) {}

    /**
     * Login pengguna.
     *
     * Autentikasi pengguna menggunakan username dan password. Mengembalikan bearer token Sanctum serta data peran dan permissions.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $result = $this->authService->login(
            $request->input('username'),
            $request->input('password'),
            $request->ip(),
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        if (isset($result['akses_terbatas']) && $result['akses_terbatas']) {
            return response()->json([
                'success' => true,
                'message' => $result['message'],
                'data'    => [
                    'token'          => $result['token'],
                    'token_type'     => 'Bearer',
                    'akses_terbatas' => true,
                    'pengguna'       => $result['pengguna'],
                    'roles'          => $result['roles'],
                    'permissions'    => $result['permissions'],
                ],
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil',
            'data'    => [
                'token'       => $result['token'],
                'token_type'  => 'Bearer',
                'pengguna'    => $result['pengguna'],
                'roles'       => $result['roles'],
                'permissions' => $result['permissions'],
            ],
        ]);
    }

    /**
     * Logout pengguna.
     *
     * Mencabut token autentikasi saat ini.
     */
    public function logout(Request $request): JsonResponse
    {
        $this->authService->logout($request->user());

        return response()->json([
            'success' => true,
            'message' => 'Logout berhasil',
        ]);
    }

    /**
     * Data profil pengguna login saat ini.
     *
     * Mendapatkan informasi data pengguna saat ini beserta peran dan permission Spatie.
     */
    public function me(Request $request): JsonResponse
    {
        $pengguna = $request->user();
        $spatie   = $this->authService->dataSpatie($pengguna);

        return response()->json([
            'success' => true,
            'message' => 'Data pengguna berhasil diambil',
            'data'    => [
                'pengguna'    => $this->authService->dataPengguna($pengguna),
                'roles'       => $spatie['roles'],
                'permissions' => $spatie['permissions'],
            ],
        ]);
    }

    /**
     * Setujui pernyataan kepatuhan pasca sanksi.
     *
     * Mengubah status wajib_pernyataan pengguna menjadi false setelah mencentang persetujuan peringatan sanksi rendah atau pengaktifan kembali akun.
     */
    public function setujuiPernyataan(Request $request): JsonResponse
    {
        $request->validate([
            'setuju' => ['required', 'accepted'],
        ], [
            'setuju.required' => 'Anda wajib menyetujui pernyataan kepatuhan terlebih dahulu.',
            'setuju.accepted' => 'Anda wajib mencentang pernyataan kepatuhan terlebih dahulu.',
        ]);

        $result = $this->authService->setujuiPernyataan($request->user());

        return response()->json([
            'success' => true,
            'message' => $result['message'],
            'data'    => [
                'pengguna' => $result['pengguna'],
            ],
        ]);
    }
}
