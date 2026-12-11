<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('detail_laporan', function (Blueprint $table) {
            $table->id('id_detail_laporan');
            $table->unsignedBigInteger('id_laporan');
            $table->unsignedBigInteger('id_organisasi_pelapor');
            $table->unsignedBigInteger('id_alasan_pelaporan');
            $table->text('keterangan');
            $table->string('bukti_path', 500)->nullable();
            $table->enum('status_detail', ['menunggu', 'ditinjau', 'selesai', 'ditolak'])->default('menunggu');
            $table->timestamp('dibuat_pada')->nullable();
            $table->timestamp('diperbarui_pada')->nullable();

            $table->foreign('id_laporan')
                ->references('id_laporan')->on('laporan_konten')
                ->onDelete('cascade');

            $table->foreign('id_organisasi_pelapor')
                ->references('id_organisasi')->on('organisasi')
                ->onDelete('cascade');

            $table->foreign('id_alasan_pelaporan')
                ->references('id_alasan_pelaporan')->on('alasan_pelaporan')
                ->onDelete('restrict');

            $table->unique(['id_laporan', 'id_organisasi_pelapor'], 'uq_detail_laporan_pelapor');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('detail_laporan');
    }
};
