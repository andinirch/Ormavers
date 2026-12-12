<?php

namespace App\Http\Controllers;

use App\Services\ChatService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Chat & Kirim Pesan')]
class ChatController extends Controller
{
    public function __construct(
        protected ChatService $chatService,
    ) {}

    /**
     * Daftar percakapan (Akun Organisasi & Administrator).
     *
     * Menampilkan daftar percakapan beserta pesan terakhir, jumlah pesan belum dibaca, dan status online lawan bicara.
     */
    public function index(Request $request): JsonResponse
    {
        $result = $this->chatService->daftarPercakapan($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['empty']
                ? 'Belum ada percakapan'
                : 'Daftar percakapan berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Mulai percakapan baru atau buka percakapan yang sudah ada (Akun Organisasi).
     *
     * Mengirim id_organisasi_tujuan untuk chat antar organisasi, atau tujuan="administrator" untuk Hubungi Administrator.
     */
    public function mulaiPercakapan(Request $request): JsonResponse
    {
        $result = $this->chatService->mulaiPercakapan(
            $request->user(),
            $request->only(['id_organisasi_tujuan', 'tujuan'])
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
        ], $result['status_code']);
    }

    /**
     * Buka halaman percakapan beserta riwayat pesan (Akun Organisasi & Administrator).
     *
     * Mengambil riwayat pesan dan otomatis menandai pesan dari lawan bicara sebagai terbaca.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $result = $this->chatService->bukaPercakapan($id, $request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Riwayat percakapan berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Kirim pesan teks dalam percakapan (Akun Organisasi & Administrator).
     */
    public function kirimPesan(Request $request, int $id): JsonResponse
    {
        $result = $this->chatService->kirimPesan(
            $id,
            $request->user(),
            $request->only(['isi', 'isi_pesan'])
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Pesan berhasil dikirim',
            'data'    => $result['data'],
        ], 201);
    }
}