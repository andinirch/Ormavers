<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('alasan_pelaporan', function (Blueprint $table) {
            $table->id('id_alasan_pelaporan');
            $table->string('nama_alasan', 150)->unique();
            $table->text('deskripsi')->nullable();
            $table->timestamp('dibuat_pada')->nullable();
            $table->timestamp('diperbarui_pada')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('alasan_pelaporan');
    }
};
