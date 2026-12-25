<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventPoster;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

#[Group('Master Data & Publik')]
class PublicEventController extends Controller
{
    /**
     * Daftar event terbaru multi universitas untuk landing page.
     *
     * Mengembalikan maksimal 5 event terbaru (dapat diatur lewat query `limit`, 1-12)
     * dengan jangkauan publikasi `multi_universitas` yang aktif moderasi.
     */
    public function terbaru(Request $request): JsonResponse
    {
        $limitRaw = $request->query('limit');
        $limit = is_numeric($limitRaw) ? (int) $limitRaw : 5;
        $limit = max(1, min($limit, 12));

        $events = Event::query()
            ->select([
                'id',
                'id_organisasi',
                'id_kategori',
                'judul',
                'tanggal_event',
                'start_time',
                'end_time',
                'periode_mulai',
                'periode_selesai',
                'jangkauan_publikasi',
                'status_moderasi',
                'dibuat_pada',
            ])
            ->with([
                'organisasi:id_organisasi,nama_organisasi,jenis_organisasi',
                'kategori:id,nama_kategori',
                'posterUtama:id,id_event,nama_file_asli,path_file,is_utama',
                'posters:id,id_event,nama_file_asli,path_file,is_utama',
            ])
            ->where('jangkauan_publikasi', 'multi_universitas')
            ->aktifModerasi()
            ->whereHas('organisasi', function ($query) {
                $query->where('status_organisasi', 'aktif')
                    ->whereHas('akunOrganisasi', function ($akunQuery) {
                        $akunQuery->where('status_akun', 'aktif');
                    });
            })
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();

        $now = now();
        $data = [];

        foreach ($events as $ev) {
            if (! $ev instanceof Event) {
                continue;
            }

            $poster = $ev->posterUtama;
            if (! $poster instanceof EventPoster) {
                $poster = $ev->posters->sortBy('id')->first();
            }

            $posterData = null;
            if ($poster instanceof EventPoster) {
                $posterData = [
                    'id'             => (int) $poster->id,
                    'nama_file_asli' => $poster->nama_file_asli,
                    'path_file'      => $poster->path_file,
                ];
            }

            $statusPendaftaran = Event::resolveStatusPendaftaran(
                $ev->tanggal_event,
                $ev->start_time,
                $ev->end_time,
                $ev->periode_mulai,
                $ev->periode_selesai,
                $now,
            );

            $data[] = [
                'id'                  => (int) $ev->id,
                'judul'               => $ev->judul,
                'tanggal_event'       => $ev->tanggal_event?->format('Y-m-d H:i:s'),
                'nama_kategori'       => $ev->kategori?->nama_kategori,
                'jangkauan_publikasi' => $ev->jangkauan_publikasi,
                'status_pendaftaran'  => $statusPendaftaran,
                'poster'              => $posterData['path_file'] ?? null,
                'poster_utama'        => $posterData,
                'organisasi'          => $ev->organisasi ? [
                    'id_organisasi'    => (int) $ev->organisasi->id_organisasi,
                    'nama_organisasi'  => $ev->organisasi->nama_organisasi,
                    'jenis_organisasi' => $ev->organisasi->jenis_organisasi,
                ] : null,
                'dibuat_pada'         => $ev->dibuat_pada?->format('Y-m-d H:i:s'),
            ];
        }

        return response()->json([
            'success' => true,
            'message' => 'Daftar event terbaru berhasil diambil',
            'data'    => [
                'events' => $data,
            ],
        ]);
    }
}
