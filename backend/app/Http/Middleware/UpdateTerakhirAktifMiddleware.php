<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class UpdateTerakhirAktifMiddleware
{
    /**
     * ORMV-1-45 [SO]: Memperbarui kolom terakhir_aktif pengguna maksimal sekali per menit.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && Schema::hasColumn($user->getTable(), 'terakhir_aktif')) {
            $terakhirAktif = $user->terakhir_aktif
                ? Carbon::parse($user->terakhir_aktif)
                : null;

            if ($terakhirAktif === null || $terakhirAktif->lte(now()->subMinute())) {
                $user->forceFill(['terakhir_aktif' => now()])->saveQuietly();
            }
        }

        return $next($request);
    }
}