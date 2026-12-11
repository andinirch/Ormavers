<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('laporan_konten', function (Blueprint $table) {
            $table->id('id_laporan');
            $table->enum('jenis_konten', ['event', 'portofolio']);
            $table->unsignedBigInteger('id_event')->nullable();
            $table->unsignedBigInteger('id_portofolio')->nullable();
            $table->unsignedBigInteger('id_organisasi_terlapor');
            $table->enum('status_laporan', ['menunggu', 'ditinjau', 'selesai', 'ditolak'])->default('menunggu');
            $table->unsignedInteger('jumlah_pelapor')->default(0);
            $table->timestamp('dibuat_pada')->nullable();
            $table->timestamp('diperbarui_pada')->nullable();

            $table->foreign('id_event')
                ->references('id')->on('event')
                ->onDelete('cascade');

            $table->foreign('id_portofolio')
                ->references('id_portofolio')->on('portofolio')
                ->onDelete('cascade');

            $table->foreign('id_organisasi_terlapor')
                ->references('id_organisasi')->on('organisasi')
                ->onDelete('cascade');

            $table->unique(['jenis_konten', 'id_event'], 'uq_laporan_konten_event');
            $table->unique(['jenis_konten', 'id_portofolio'], 'uq_laporan_konten_portofolio');
            $table->index('status_laporan', 'idx_laporan_konten_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('laporan_konten');
    }
};
