<?php

namespace App\Http\Controllers;

use App\Services\AkunSanksiService;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Akun Sanksi')]
class AkunSanksiController extends Controller
{
    public function __construct(
        protected AkunSanksiService $akunSanksiService,
    ) {}

    /**
     * Daftar akun organisasi yang dikenai sanksi (Administrator).
     *
     * Mengambil daftar akun organisasi yang sedang ditangguhkan, dinonaktifkan, atau dikenai pembatasan fitur aktif.
     */
    public function index(): JsonResponse
    {
        $result = $this->akunSanksiService->daftarAkunDikenaiSanksi();

        if ($result['empty']) {
            return response()->json([
                'success' => true,
                'message' => 'Tidak ada akun organisasi yang sedang dikenai sanksi',
                'data'    => [],
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar akun dikenai sanksi berhasil diambil',
            'data'    => $result['items'],
        ]);
    }

    /**
     * Detail akun dan status sanksi (Administrator).
     *
     * Menampilkan status akun organisasi, pembatasan fitur aktif, dan riwayat pelanggaran organisasi.
     */
    public function show(int $id): JsonResponse
    {
        $result = $this->akunSanksiService->detailSanksiAkun($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail akun dan status sanksi berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Dialog konfirmasi aktifkan kembali akun atau cabut pembatasan fitur (Administrator).
     */
    #[QueryParameter('aksi', description: 'Jenis tindakan pemulihan (aktifkan_akun atau cabut_pembatasan)', required: false, type: 'string')]
    public function konfirmasiAktifkan(Request $request, int $id): JsonResponse
    {
        $result = $this->akunSanksiService->konfirmasiAktifkan(
            $id,
            $request->query('aksi')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Dialog konfirmasi berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Aktifkan kembali akun atau cabut pembatasan fitur (Administrator).
     *
     * Mengaktifkan kembali akun (dan menandai wajib pernyataan pada login berikutnya) atau mencabut pembatasan fitur aktif, serta mencatat log aktivitas.
     */
    public function aktifkan(Request $request, int $id): JsonResponse
    {
        $result = $this->akunSanksiService->aktifkanKembali(
            $id,
            $request->input('aksi'),
            $request->user()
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
            'data'    => $result['data'],
        ]);
    }
}