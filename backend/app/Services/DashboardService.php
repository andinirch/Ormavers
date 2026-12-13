<?php

namespace App\Services;

use App\Models\DashboardModel;
use App\Models\Organisasi;
use App\Models\Pengguna;

class DashboardService
{
    /**
     * ORMV-1-44: Ambil data dashboard sesuai peran pengguna yang sedang login.
     */
    public function getDashboard(Pengguna $pengguna): array
    {
        $peran = $pengguna->peran;

        if ($peran === 'super_admin') {
            return [
                'data' => array_merge(
                    ['peran' => 'super_admin'],
                    DashboardModel::getRingkasanSuperAdmin()
                ),
            ];
        }

        if ($peran === 'administrator') {
            return [
                'data' => array_merge(
                    ['peran' => 'administrator'],
                    DashboardModel::getRingkasanAdministrator()
                ),
            ];
        }

        if ($peran === 'akun_organisasi') {
            $organisasi = Organisasi::query()
                ->select('id_organisasi', 'jenis_organisasi')
                ->where('id_akun_organisasi', $pengguna->id_pengguna)
                ->first();

            if (! $organisasi) {
                return [
                    'error'  => 'Data organisasi untuk akun ini tidak ditemukan',
                    'status' => 404,
                ];
            }

            if (strtoupper((string) $organisasi->jenis_organisasi) === 'BEM') {
                $dashboardBem = DashboardModel::getDashboardBEM((int) $organisasi->id_organisasi);

                return [
                    'data' => array_merge(
                        [
                            'peran'            => 'akun_organisasi',
                            'jenis_organisasi' => 'BEM',
                        ],
                        $dashboardBem ?? []
                    ),
                ];
            }

            $dashboardHmjUkm = DashboardModel::getDashboardHmjUkm((int) $organisasi->id_organisasi);

            return [
                'data' => array_merge(
                    [
                        'peran'            => 'akun_organisasi',
                        'jenis_organisasi' => $organisasi->jenis_organisasi,
                    ],
                    $dashboardHmjUkm ?? []
                ),
            ];
        }

        if ($peran === 'anggota') {
            return [
                'data' => array_merge(
                    ['peran' => 'anggota'],
                    DashboardModel::getDashboardAnggota((int) $pengguna->id_pengguna)
                ),
            ];
        }

        return [
            'error'  => 'Peran pengguna tidak dikenali',
            'status' => 403,
        ];
    }
}