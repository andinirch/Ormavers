<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organisasi', function (Blueprint $table) {
            if (! Schema::hasColumn('organisasi', 'tahun_berdiri')) {
                $table->unsignedSmallInteger('tahun_berdiri')->nullable()->after('nomor_telepon');
            }
        });

        Schema::table('profil_anggota', function (Blueprint $table) {
            if (! Schema::hasColumn('profil_anggota', 'nama_ibu_kandung')) {
                $table->string('nama_ibu_kandung', 100)->nullable()->after('nomor_whatsapp');
            }
            if (! Schema::hasColumn('profil_anggota', 'nama_restoran_favorit')) {
                $table->string('nama_restoran_favorit', 100)->nullable()->after('nama_ibu_kandung');
            }
        });
    }

    public function down(): void
    {
        Schema::table('profil_anggota', function (Blueprint $table) {
            $dropCols = array_values(array_filter(
                ['nama_ibu_kandung', 'nama_restoran_favorit'],
                fn (string $col) => Schema::hasColumn('profil_anggota', $col)
            ));
            if ($dropCols !== []) {
                $table->dropColumn($dropCols);
            }
        });

        Schema::table('organisasi', function (Blueprint $table) {
            if (Schema::hasColumn('organisasi', 'tahun_berdiri')) {
                $table->dropColumn('tahun_berdiri');
            }
        });
    }
};
