<?php

namespace App\Http\Controllers;

use App\Services\NotifikasiService;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Notifikasi Organisasi')]
class NotifikasiController extends Controller
{
    public function __construct(
        protected NotifikasiService $notifikasiService,
    ) {}

    /**
     * Daftar notifikasi organisasi.
     *
     * Mengambil daftar notifikasi milik organisasi pengguna.
     */
    #[QueryParameter('sudah_baca', description: 'Filter status baca notifikasi (1/0 atau true/false)', type: 'boolean')]
    #[QueryParameter('jenis', description: 'Filter berdasarkan jenis notifikasi', type: 'string')]
    public function index(Request $request): JsonResponse
    {
        $result = $this->notifikasiService->getDaftarNotifikasi($request->user(), $request->query());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data'],
        ]);
    }

    /**
     * Jumlah notifikasi belum dibaca.
     *
     * Mengambil jumlah notifikasi yang belum dibaca untuk badge ikon lonceng.
     */
    public function unreadCount(Request $request): JsonResponse
    {
        $result = $this->notifikasiService->getUnreadCount($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        $unreadCount = $result['data']['unread_count'] ?? 0;

        return response()->json([
            'success'      => true,
            'unread_count' => $unreadCount,
            'data'         => $result['data'],
        ]);
    }

    /**
     * Tandai notifikasi sebagai dibaca.
     *
     * Menandai satu notifikasi sebagai sudah dibaca.
     */
    public function markAsRead(Request $request, int|string $id): JsonResponse
    {
        $result = $this->notifikasiService->tandaiDibaca($request->user(), (int) $id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data'],
        ]);
    }

    /**
     * Tandai semua notifikasi sebagai dibaca.
     *
     * Menandai seluruh notifikasi belum dibaca menjadi sudah dibaca.
     */
    public function markAllAsRead(Request $request): JsonResponse
    {
        $result = $this->notifikasiService->tandaiSemuaDibaca($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data'],
        ]);
    }
}
