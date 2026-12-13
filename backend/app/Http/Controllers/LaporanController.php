<?php

namespace App\Http\Controllers;

use App\Http\Requests\KirimLaporanRequest;
use App\Services\LaporanService;
use Dedoc\Scramble\Attributes\Group;
use Dedoc\Scramble\Attributes\QueryParameter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

#[Group('Laporan Konten')]
class LaporanController extends Controller
{
    public function __construct(
        protected LaporanService $laporanService,
    ) {}

    /**
     * Data form laporan konten.
     *
     * Mengambil data awal formulir pelaporan konten (validasi akses, cek riwayat pelaporan, dan daftar alasan pelaporan).
     */
    #[QueryParameter('jenis_konten', description: 'Jenis konten yang dilaporkan (event atau portofolio)', required: true, type: 'string')]
    #[QueryParameter('id_konten', description: 'ID konten target (event.id atau portofolio.id_portofolio)', required: true, type: 'int')]
    public function formLaporan(Request $request): JsonResponse
    {
        $result = $this->laporanService->formLaporan(
            $request->user(),
            $request->query('jenis_konten'),
            $request->query('id_konten')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data formulir laporan berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Kirim laporan konten.
     *
     * Mengirim laporan konten (event atau portofolio) milik organisasi lain beserta bukti tangkapan layar opsional.
     */
    public function kirimLaporan(KirimLaporanRequest $request): JsonResponse
    {
        $result = $this->laporanService->kirimLaporan(
            $request->user(),
            $request->validated(),
            $request->file('bukti')
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Laporan konten berhasil dikirim',
            'data'    => $result['data'],
        ], 201);
    }

    /**
     * Daftar laporan konten (Administrator).
     *
     * Mengambil daftar seluruh kasus laporan konten beserta jumlah pelapor dan statusnya.
     */
    public function index(): JsonResponse
    {
        $result = $this->laporanService->daftarLaporan();

        if ($result['empty']) {
            return response()->json([
                'success' => true,
                'message' => 'Belum ada laporan',
                'data'    => [],
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar laporan konten berhasil diambil',
            'data'    => $result['items'],
        ]);
    }

    /**
     * Detail laporan konten (Administrator).
     *
     * Menampilkan detail kasus laporan, data/status konten yang dilaporkan, alasan, keterangan, dan bukti pelapor.
     */
    public function show(int $id): JsonResponse
    {
        $result = $this->laporanService->detailLaporan($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail laporan konten berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Konfirmasi suspend konten (Administrator).
     *
     * Mengambil informasi ringkasan kasus laporan dan konten aktif sebelum Administrator mengonfirmasi tindakan suspend.
     */
    public function konfirmasiSuspend(int $id): JsonResponse
    {
        $result = $this->laporanService->konfirmasiSuspend($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Konfirmasi suspend konten berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Suspend konten (Administrator).
     *
     * Menangguhkan konten yang dilaporkan sementara sebelum peninjauan selesai, memperbarui status laporan menjadi disuspend, mengirim notifikasi moderasi, dan mencatat log aktivitas.
     */
    public function suspend(Request $request, int $id): JsonResponse
    {
        $result = $this->laporanService->suspendKonten($id, $request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Konten berhasil disuspend',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Konfirmasi pelanggaran konten (Administrator).
     *
     * Mengambil ringkasan kasus laporan dan status konten (aktif atau disuspend) sebelum Administrator mengonfirmasi pelanggaran.
     */
    public function konfirmasiPelanggaran(int $id): JsonResponse
    {
        $result = $this->laporanService->konfirmasiPelanggaran($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Dialog konfirmasi pelanggaran berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Sembunyikan konten karena pelanggaran (Administrator).
     *
     * Mengubah status konten menjadi disembunyikan, memperbarui status laporan menjadi ditindak, mengirim notifikasi moderasi, dan mencatat log aktivitas.
     */
    public function sembunyikan(Request $request, int $id): JsonResponse
    {
        $result = $this->laporanService->sembunyikanKonten($id, $request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Pelanggaran berhasil dikonfirmasi',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Konfirmasi tolak laporan konten (Administrator).
     *
     * Mengambil ringkasan kasus laporan berstatus menunggu atau disuspend sebelum Administrator mengonfirmasi penolakan laporan.
     */
    public function konfirmasiTolak(int $id): JsonResponse
    {
        $result = $this->laporanService->konfirmasiTolak($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Dialog konfirmasi tolak laporan berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Tolak laporan konten (Administrator).
     *
     * Mengubah status laporan menjadi ditolak, memulihkan status konten menjadi aktif jika sebelumnya disuspend, dan mencatat log aktivitas.
     */
    public function tolak(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'alasan' => ['nullable', 'string', 'max:1000'],
        ]);

        $result = $this->laporanService->tolakLaporan(
            $id,
            $request->user(),
            $validated['alasan'] ?? null
        );

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Laporan berhasil ditolak',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Konfirmasi hapus konten (Administrator).
     *
     * Memeriksa status konten (harus disuspend atau disembunyikan) sebelum menampilkan dialog konfirmasi penghapusan permanen.
     */
    public function konfirmasiHapus(int $id): JsonResponse
    {
        $result = $this->laporanService->konfirmasiHapus($id);

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Dialog konfirmasi hapus konten berhasil diambil',
            'data'    => $result['data'],
        ]);
    }

    /**
     * Hapus konten secara permanen (Administrator).
     *
     * Menghapus konten yang disuspend atau disembunyikan beserta data terkait, memperbarui status laporan menjadi ditindak, mengirim notifikasi moderasi, mencatat log aktivitas, dan menghapus berkas poster.
     */
    public function hapus(Request $request, int $id): JsonResponse
    {
        $result = $this->laporanService->hapusKonten($id, $request->user());

        if (isset($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
            ], $result['status']);
        }

        foreach ($result['poster_paths'] ?? [] as $posterPath) {
            if ($posterPath && Storage::disk('public')->exists($posterPath)) {
                Storage::disk('public')->delete($posterPath);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Konten berhasil dihapus',
            'data'    => $result['data'],
        ]);
    }
}