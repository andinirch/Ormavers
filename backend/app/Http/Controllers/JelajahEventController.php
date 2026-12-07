<?php

namespace App\Http\Controllers;

use App\Services\EventService;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Jelajah & Share Event')]
class JelajahEventController extends Controller
{
    public function __construct(
        protected EventService $eventService,
    ) {}

    /**
     * Jelajah event, cari & filter.
     *
     * Menampilkan daftar event yang tersedia dengan fitur pencarian dan filter.
     */
    #[QueryParameter('q', description: 'Kata kunci pencarian judul, deskripsi, atau tag event', type: 'string')]
    #[QueryParameter('id_kategori', description: 'Filter berdasarkan ID kategori event', type: 'int')]
    #[QueryParameter('kategori', description: 'Filter berdasarkan nama atau ID kategori event', type: 'string')]
    #[QueryParameter('tanggal_mulai', description: 'Filter tanggal event mulai (YYYY-MM-DD)', type: 'string', format: 'date')]
    #[QueryParameter('tanggal_selesai', description: 'Filter tanggal event selesai (YYYY-MM-DD)', type: 'string', format: 'date')]
    #[QueryParameter('page', description: 'Nomor halaman paginasi', type: 'int', default: 1)]
    public function index(Request $request): JsonResponse
    {
        $result = $this->eventService->getJelajahEvent($request->user(), $request->all());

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

    /**
     * Lihat detail event lengkap.
     *
     * Menampilkan detail lengkap sebuah event.
     */
    public function show(Request $request, int|string $id): JsonResponse
    {
        $result = $this->eventService->getDetailEventPublik($request->user(), (int) $id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail event berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Dapatkan tautan bagikan event.
     *
     * Menghasilkan tautan untuk membagikan event.
     */
    public function bagikan(Request $request, int|string $id): JsonResponse
    {
        $result = $this->eventService->bagikanEvent($request->user(), (int) $id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Tautan bagikan event berhasil didapatkan',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Buka event via sharelink.
     *
     * Mengakses detail event melalui tautan berbagi.
     */
    public function bukaSharelink(Request $request, string $token): JsonResponse
    {
        $result = $this->eventService->bukaSharelink($request->user(), $token);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail event berhasil diambil',
            'data'    => $result['data'],
        ]);
    }
}
