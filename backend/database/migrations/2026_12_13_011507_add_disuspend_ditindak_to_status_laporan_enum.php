<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql' && Schema::hasTable('laporan_konten') && Schema::hasColumn('laporan_konten', 'status_laporan')) {
            DB::statement("ALTER TABLE laporan_konten MODIFY COLUMN status_laporan ENUM('menunggu', 'ditinjau', 'disuspend', 'ditindak', 'selesai', 'ditolak') NOT NULL DEFAULT 'menunggu'");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql' && Schema::hasTable('laporan_konten') && Schema::hasColumn('laporan_konten', 'status_laporan')) {
            DB::statement("ALTER TABLE laporan_konten MODIFY COLUMN status_laporan ENUM('menunggu', 'ditinjau', 'selesai', 'ditolak') NOT NULL DEFAULT 'menunggu'");
        }
    }
};