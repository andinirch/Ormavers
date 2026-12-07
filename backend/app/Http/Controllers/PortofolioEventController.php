<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePortofolioEventRequest;
use App\Services\EventService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Manajemen Event Organisasi')]
class PortofolioEventController extends Controller
{
    public function __construct(
        protected EventService $eventService,
    ) {}

    /**
     * Daftar event selesai milik organisasi.
     *
     * Mengambil daftar event yang sudah selesai milik organisasi untuk portofolio.
     */
    public function eventSelesai(Request $request): JsonResponse
    {
        $result = $this->eventService->getEventSelesaiUntukPortofolio($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar event selesai berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Prefill formulir portofolio dari event.
     *
     * Mengambil data prefill untuk formulir portofolio berdasarkan event selesai.
     */
    public function prefill(Request $request, int|string $id): JsonResponse
    {
        $result = $this->eventService->getPrefillPortofolio($request->user(), (int) $id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data formulir portofolio berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Simpan event ke portofolio.
     *
     * Menyimpan event yang sudah selesai ke dalam portofolio organisasi.
     */
    public function store(StorePortofolioEventRequest $request, int|string $id): JsonResponse
    {
        $result = $this->eventService->tambahEventKePortofolio(
            $request->user(),
            (int) $id,
            $request->validated(),
            $request->file('dokumentasi')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Portofolio berhasil ditambahkan',
            'data'    => $result['data'],
        ], 201);
    }
}
