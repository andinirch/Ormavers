<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreEventRequest;
use App\Http\Requests\UpdateEventRequest;
use App\Services\EventService;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Manajemen Event Organisasi')]
class EventController extends Controller
{
    public function __construct(
        protected EventService $eventService,
    ) {}

    /**
     * Lihat event saya.
     *
     * Mengambil daftar event milik organisasi pengguna.
     */
    public function index(Request $request): JsonResponse
    {
        $result = $this->eventService->getEventSaya($request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => empty($result['data']) ? 'Belum ada event' : 'Daftar event berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Buat event baru.
     *
     * Membuat event baru untuk organisasi.
     */
    public function store(StoreEventRequest $request): JsonResponse
    {
        $posters = $request->file('poster', []);

        $result = $this->eventService->buatEvent(
            $request->user(),
            $request->validated(),
            is_array($posters) ? $posters : [$posters]
        );

        if (isset($result['error'])) {
            $payload = [
                'success' => false,
                'message' => $result['error'],
            ];
            if (array_key_exists('data', $result)) {
                $payload['data'] = $result['data'];
            }

            return response()->json($payload, $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Event berhasil dibuat',
            'data'    => $result['data'],
        ], 201);
    }

    /**
     * Detail event organisasi.
     *
     * Mengambil detail event berdasarkan ID.
     */
    public function show(Request $request, int|string $id): JsonResponse
    {
        $result = $this->eventService->getDetail($request->user(), (int) $id);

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
     * Edit event.
     *
     * Memperbarui event berdasarkan ID. Gunakan POST untuk upload poster (`multipart/form-data`).
     */
    public function update(UpdateEventRequest $request, int|string $id): JsonResponse
    {
        $posters = $request->file('poster', []);
        $postersArray = $posters ? (is_array($posters) ? $posters : [$posters]) : null;

        try {
            $result = $this->eventService->editEvent(
                $request->user(),
                (int) $id,
                $request->validated(),
                $postersArray
            );
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        if (isset($result['error'])) {
            $payload = [
                'success' => false,
                'message' => $result['error'],
            ];
            if (array_key_exists('data', $result)) {
                $payload['data'] = $result['data'];
            }

            return response()->json($payload, $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Event berhasil diperbarui',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Hapus event.
     *
     * Menghapus event berdasarkan ID.
     */
    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $result = $this->eventService->hapusEvent($request->user(), (int) $id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Event berhasil dihapus',
            'data'    => $result['data'],
        ]);
    }
}
