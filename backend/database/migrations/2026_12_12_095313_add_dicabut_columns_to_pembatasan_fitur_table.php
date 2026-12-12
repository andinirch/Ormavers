<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pembatasan_fitur')) {
            Schema::table('pembatasan_fitur', function (Blueprint $table) {
                if (! Schema::hasColumn('pembatasan_fitur', 'dicabut_oleh')) {
                    $table->unsignedBigInteger('dicabut_oleh')
                        ->nullable()
                        ->after('aktif');

                    $table->foreign('dicabut_oleh')
                        ->references('id_pengguna')
                        ->on('pengguna')
                        ->onDelete('set null');
                }

                if (! Schema::hasColumn('pembatasan_fitur', 'dicabut_pada')) {
                    $table->timestamp('dicabut_pada')
                        ->nullable()
                        ->after('dicabut_oleh');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('pembatasan_fitur')) {
            Schema::table('pembatasan_fitur', function (Blueprint $table) {
                if (Schema::hasColumn('pembatasan_fitur', 'dicabut_oleh')) {
                    $table->dropForeign(['dicabut_oleh']);
                    $table->dropColumn('dicabut_oleh');
                }

                if (Schema::hasColumn('pembatasan_fitur', 'dicabut_pada')) {
                    $table->dropColumn('dicabut_pada');
                }
            });
        }
    }
};