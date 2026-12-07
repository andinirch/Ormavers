<?php

namespace App\Http\Controllers;

use App\Http\Requests\JawabAjakanRequest;
use App\Http\Requests\KirimAjakanRequest;
use App\Services\AjakanService;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Ajakan Kolaborasi & Undangan Event')]
class AjakanController extends Controller
{
    public function __construct(
        protected AjakanService $ajakanService,
    ) {}

    /**
     * Daftar organisasi tersedia untuk ajakan/undangan.
     *
     * Mengambil daftar organisasi yang tersedia untuk diajak kolaborasi atau diundang ke event.
     */
    #[QueryParameter('jenis', description: 'Jenis ajakan (kolaborator atau undangan)', type: 'string', default: 'kolaborator')]
    #[QueryParameter('q', description: 'Kata kunci pencarian nama organisasi atau universitas', type: 'string')]
    #[QueryParameter('search', description: 'Alias kata kunci pencarian', type: 'string')]
    #[QueryParameter('id_universitas', description: 'Filter berdasarkan ID universitas', type: 'int')]
    #[QueryParameter('jenis_organisasi', description: 'Filter jenis organisasi (bem, hmj, ukm)', type: 'string')]
    #[QueryParameter('id_bidang', description: 'Filter berdasarkan ID bidang organisasi', type: 'int')]
    public function organisasiTersedia(Request $request, int|string $id): JsonResponse
    {
        $jenis = $request->query('jenis', 'kolaborator');
        $result = $this->ajakanService->getOrganisasiTersedia(
            $request->user(),
            (int) $id,
            $jenis,
            $request->query()
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar organisasi tersedia berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Kirim ajakan kolaborasi.
     *
     * Mengirim ajakan kolaborasi ke satu atau lebih organisasi.
     */
    public function ajakKolaborasi(KirimAjakanRequest $request, int|string $id): JsonResponse
    {
        $result = $this->ajakanService->kirimAjakan(
            $request->user(),
            (int) $id,
            'kolaborator',
            $request->validated('organisasi_ids')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data']['ajakan'],
        ], 201);
    }

    /**
     * Batalkan ajakan kolaborasi.
     *
     * Membatalkan ajakan kolaborasi yang belum dijawab.
     */
    public function batalkanKolaborasi(Request $request, int|string $id, int|string $id_ajakan): JsonResponse
    {
        $result = $this->ajakanService->batalkanAjakan(
            $request->user(),
            (int) $id,
            (int) $id_ajakan
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data']['ajakan'],
        ]);
    }

    /**
     * Kirim undangan event.
     *
     * Mengirim undangan event ke satu atau lebih organisasi.
     */
    public function undangOrganisasi(KirimAjakanRequest $request, int|string $id): JsonResponse
    {
        $result = $this->ajakanService->kirimAjakan(
            $request->user(),
            (int) $id,
            'undangan',
            $request->validated('organisasi_ids')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data']['ajakan'],
        ], 201);
    }

    /**
     * Batalkan undangan event.
     *
     * Membatalkan undangan event yang belum dijawab.
     */
    public function batalkanUndangan(Request $request, int|string $id, int|string $id_ajakan): JsonResponse
    {
        $result = $this->ajakanService->batalkanAjakan(
            $request->user(),
            (int) $id,
            (int) $id_ajakan
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data']['ajakan'],
        ]);
    }

    /**
     * Rekapitulasi ajakan/undangan event.
     *
     * Mengambil rekapitulasi status ajakan/undangan yang dikirimkan oleh pembuat event.
     */
    #[QueryParameter('jenis', description: 'Filter jenis ajakan (kolaborator atau undangan)', type: 'string')]
    public function ajakanEvent(Request $request, int|string $id): JsonResponse
    {
        $result = $this->ajakanService->getAjakanEvent(
            $request->user(),
            (int) $id,
            $request->query('jenis')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar ajakan event berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Daftar ajakan/undangan masuk.
     *
     * Mengambil daftar ajakan dan undangan yang diterima oleh organisasi pengguna.
     */
    #[QueryParameter('status', description: 'Filter status ajakan (menunggu, diterima, ditolak)', type: 'string')]
    #[QueryParameter('jenis', description: 'Filter jenis ajakan (kolaborator, undangan)', type: 'string')]
    public function indexAjakanMasuk(Request $request): JsonResponse
    {
        $result = $this->ajakanService->getAjakanMasuk(
            $request->user(),
            $request->only(['status', 'jenis'])
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => empty($result['data']) ? 'Tidak ada ajakan/undangan terbaru' : 'Daftar ajakan masuk berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Detail ajakan/undangan masuk.
     *
     * Melihat detail popup ajakan atau undangan masuk.
     */
    public function showAjakanMasuk(Request $request, int|string $id_ajakan): JsonResponse
    {
        $result = $this->ajakanService->getDetailAjakanMasuk(
            $request->user(),
            (int) $id_ajakan
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail ajakan berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Jawab ajakan/undangan masuk.
     *
     * Menjawab ajakan atau undangan masuk dengan keputusan terima atau tolak.
     */
    public function jawab(JawabAjakanRequest $request, int|string $id_ajakan): JsonResponse
    {
        $result = $this->ajakanService->jawabAjakan(
            $request->user(),
            (int) $id_ajakan,
            $request->validated('keputusan'),
            $request->validated('alasan_penolakan')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => $result['data']['pesan'],
            'data'    => $result['data']['ajakan'],
        ]);
    }
}
