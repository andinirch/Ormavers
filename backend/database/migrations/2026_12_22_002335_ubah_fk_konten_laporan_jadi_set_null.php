<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('laporan_konten')) {
            return;
        }

        Schema::table('laporan_konten', function (Blueprint $table) {
            $table->dropForeign(['id_event']);
            $table->dropForeign(['id_portofolio']);
        });

        Schema::table('laporan_konten', function (Blueprint $table) {
            $table->foreign('id_event')
                ->references('id')
                ->on('event')
                ->nullOnDelete();

            $table->foreign('id_portofolio')
                ->references('id_portofolio')
                ->on('portofolio')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('laporan_konten')) {
            return;
        }

        Schema::table('laporan_konten', function (Blueprint $table) {
            $table->dropForeign(['id_event']);
            $table->dropForeign(['id_portofolio']);
        });

        Schema::table('laporan_konten', function (Blueprint $table) {
            $table->foreign('id_event')
                ->references('id')
                ->on('event')
                ->onDelete('cascade');

            $table->foreign('id_portofolio')
                ->references('id_portofolio')
                ->on('portofolio')
                ->onDelete('cascade');
        });
    }
};