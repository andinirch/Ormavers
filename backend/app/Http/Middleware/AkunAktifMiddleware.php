<?php

namespace App\Http\Middleware;

use App\Models\Organisasi;
use App\Models\PembatasanFitur;
use App\Models\SanksiAkun;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AkunAktifMiddleware
{
    public function handle(Request $request, Closure $next, ?string $fitur = null): Response
    {
        $pengguna = $request->user();

        if ($pengguna) {
            if (! $pengguna->tokenCan('*')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Silakan login ulang',
                ], 403);
            }

            if ($pengguna->status_akun === 'ditangguhkan') {
                $penangguhan = SanksiAkun::cekAtauSelesaikanPenangguhan($pengguna);

                if ($pengguna->status_akun !== 'aktif') {
                    $pesan = $penangguhan?->berlaku_sampai
                        ? 'Akun ditangguhkan sementara hingga ' . $penangguhan->berlaku_sampai->format('d-m-Y H:i')
                        : 'Akun ditangguhkan';

                    return response()->json([
                        'success' => false,
                        'message' => $pesan,
                        'data'    => $penangguhan?->berlaku_sampai ? [
                            'berlaku_sampai' => $penangguhan->berlaku_sampai->toISOString(),
                        ] : null,
                    ], 403);
                }
            } elseif ($pengguna->status_akun !== 'aktif') {
                return response()->json([
                    'success' => false,
                    'message' => 'Akun dinonaktifkan',
                ], 403);
            }

            if ($fitur !== null && $pengguna->peran === 'akun_organisasi') {
                $idOrganisasi = Organisasi::where('id_akun_organisasi', $pengguna->id_pengguna)->value('id_organisasi');

                if ($idOrganisasi) {
                    $pembatasan = PembatasanFitur::cariPembatasanAktif((int) $idOrganisasi, $fitur);

                    if ($pembatasan) {
                        $label = SanksiAkun::labelFitur($fitur);
                        $sampai = $pembatasan->berlaku_sampai?->format('d-m-Y H:i');

                        return response()->json([
                            'success' => false,
                            'message' => $sampai
                                ? "Fitur dibatasi: {$label} hingga {$sampai}"
                                : "Fitur dibatasi: {$label}",
                            'data'    => [
                                'fitur'          => $pembatasan->fitur,
                                'label_fitur'    => $label,
                                'jangka_waktu'   => $pembatasan->jangka_waktu,
                                'berlaku_sampai' => $pembatasan->berlaku_sampai?->toISOString(),
                            ],
                        ], 403);
                    }
                }
            }
        }

        return $next($request);
    }
}
