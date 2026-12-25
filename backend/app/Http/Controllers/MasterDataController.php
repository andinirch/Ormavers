<?php

namespace App\Http\Controllers;

use App\Models\AlasanPelaporan;
use App\Models\BidangOrganisasi;
use App\Models\Universitas;
use Dedoc\Scramble\Attributes\Group;
use Illuminate\Http\JsonResponse;

#[Group('Master Data & Publik')]
class MasterDataController extends Controller
{
    /**
     * Mendapatkan daftar universitas.
     *
     * Mendapatkan daftar seluruh universitas terdaftar untuk keperluan dropdown/pilihan.
     */
    public function universitas(): JsonResponse
    {
        $universitas = Universitas::select('id_universitas', 'nama_universitas', 'logo')
            ->orderBy('nama_universitas', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => $universitas,
        ]);
    }

    /**
     * Mendapatkan daftar bidang organisasi.
     *
     * Mendapatkan master data bidang organisasi.
     */
    public function bidangOrganisasi(): JsonResponse
    {
        $bidang = BidangOrganisasi::select('id_bidang', 'nama_bidang')
            ->orderBy('id_bidang', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => $bidang,
        ]);
    }

    /**
     * Mendapatkan daftar kategori event.
     *
     * Mendapatkan master kategori event untuk form pembuatan atau filter event.
     */
    public function kategoriEvent(): JsonResponse
    {
        $kategori = \App\Models\KategoriEvent::select('id', 'nama_kategori')
            ->orderBy('id', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => $kategori,
        ]);
    }

    /**
     * Mendapatkan daftar alasan pelaporan konten.
     *
     * Mendapatkan master data alasan pelaporan untuk fitur lapor konten.
     */
    public function alasanPelaporan(): JsonResponse
    {
        $alasan = AlasanPelaporan::select('id_alasan_pelaporan', 'nama_alasan', 'deskripsi')
            ->orderBy('id_alasan_pelaporan', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => $alasan,
        ]);
    }
}
