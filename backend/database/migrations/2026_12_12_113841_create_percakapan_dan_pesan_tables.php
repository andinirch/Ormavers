<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pengguna') && ! Schema::hasColumn('pengguna', 'terakhir_aktif')) {
            Schema::table('pengguna', function (Blueprint $table) {
                $table->timestamp('terakhir_aktif')
                    ->nullable()
                    ->after('wajib_pernyataan');
            });
        }

        if (! Schema::hasTable('percakapan')) {
            Schema::create('percakapan', function (Blueprint $table) {
                $table->id('id_percakapan');
                $table->string('jenis', 30); // 'antar_organisasi' atau 'administrator'
                $table->unsignedBigInteger('id_organisasi_1');
                $table->unsignedBigInteger('id_organisasi_2')->nullable();
                $table->unsignedBigInteger('id_kasus_terkait')->nullable();
                $table->timestamp('dibuat_pada')->nullable();
                $table->timestamp('diperbarui_pada')->nullable();

                $table->foreign('id_organisasi_1')
                    ->references('id_organisasi')
                    ->on('organisasi')
                    ->onDelete('cascade');

                $table->foreign('id_organisasi_2')
                    ->references('id_organisasi')
                    ->on('organisasi')
                    ->onDelete('cascade');

                $table->index(['jenis', 'id_organisasi_1', 'id_organisasi_2'], 'idx_percakapan_peserta');
            });
        }

        if (! Schema::hasTable('pesan')) {
            Schema::create('pesan', function (Blueprint $table) {
                $table->id('id_pesan');
                $table->unsignedBigInteger('id_percakapan');
                $table->unsignedBigInteger('id_pengguna_pengirim');
                $table->string('sisi_pengirim', 30); // 'organisasi_1', 'organisasi_2', atau 'administrator'
                $table->text('isi');
                $table->timestamp('dikirim_pada')->nullable();
                $table->timestamp('dibaca_pada')->nullable();

                $table->foreign('id_percakapan')
                    ->references('id_percakapan')
                    ->on('percakapan')
                    ->onDelete('cascade');

                $table->foreign('id_pengguna_pengirim')
                    ->references('id_pengguna')
                    ->on('pengguna')
                    ->onDelete('cascade');

                $table->index(['id_percakapan', 'dikirim_pada'], 'idx_pesan_percakapan_waktu');
                $table->index(['id_percakapan', 'sisi_pengirim', 'dibaca_pada'], 'idx_pesan_belum_dibaca');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('pesan');
        Schema::dropIfExists('percakapan');

        if (Schema::hasTable('pengguna') && Schema::hasColumn('pengguna', 'terakhir_aktif')) {
            Schema::table('pengguna', function (Blueprint $table) {
                $table->dropColumn('terakhir_aktif');
            });
        }
    }
};