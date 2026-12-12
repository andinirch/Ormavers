<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pengguna')) {
            if (! Schema::hasColumn('pengguna', 'wajib_pernyataan')) {
                Schema::table('pengguna', function (Blueprint $table) {
                    $table->boolean('wajib_pernyataan')
                        ->default(false)
                        ->after('status_akun');
                });
            }

            if (DB::getDriverName() === 'mysql' && Schema::hasColumn('pengguna', 'status_akun')) {
                DB::statement("ALTER TABLE pengguna MODIFY COLUMN status_akun VARCHAR(30) NOT NULL DEFAULT 'aktif'");
            }
        }

        if (! Schema::hasTable('pengaturan')) {
            Schema::create('pengaturan', function (Blueprint $table) {
                $table->id('id_pengaturan');
                $table->string('nama_pengaturan', 100)->unique();
                $table->text('nilai');
                $table->text('deskripsi')->nullable();
                $table->timestamp('dibuat_pada')->nullable();
                $table->timestamp('diperbarui_pada')->nullable();
            });

            DB::table('pengaturan')->insert([
                'nama_pengaturan' => 'ambang_batas_pelapor',
                'nilai'           => '3',
                'deskripsi'       => 'Jumlah minimal pelapor sebelum Administrator dapat memberikan sanksi akun organisasi.',
                'dibuat_pada'     => now(),
                'diperbarui_pada' => now(),
            ]);
        }

        if (! Schema::hasTable('sanksi_akun')) {
            Schema::create('sanksi_akun', function (Blueprint $table) {
                $table->id('id_sanksi');
                $table->unsignedBigInteger('id_organisasi');
                $table->unsignedBigInteger('id_laporan')->nullable();
                $table->unsignedBigInteger('diberikan_oleh');
                $table->unsignedBigInteger('dicabut_oleh')->nullable();
                $table->string('tingkat_sanksi', 20);
                $table->string('bentuk_sanksi', 30);
                $table->string('fitur_dibatasi', 100)->nullable();
                $table->integer('jangka_waktu')->nullable();
                $table->dateTime('berlaku_sampai')->nullable();
                $table->text('keterangan')->nullable();
                $table->string('status_sanksi', 30)->default('aktif');
                $table->timestamp('dicabut_pada')->nullable();
                $table->timestamp('dibuat_pada')->nullable();
                $table->timestamp('diperbarui_pada')->nullable();

                $table->foreign('id_organisasi')
                    ->references('id_organisasi')
                    ->on('organisasi')
                    ->onDelete('cascade');

                $table->foreign('id_laporan')
                    ->references('id_laporan')
                    ->on('laporan_konten')
                    ->onDelete('set null');

                $table->foreign('diberikan_oleh')
                    ->references('id_pengguna')
                    ->on('pengguna')
                    ->onDelete('restrict');

                $table->foreign('dicabut_oleh')
                    ->references('id_pengguna')
                    ->on('pengguna')
                    ->onDelete('set null');
            });
        }

        if (! Schema::hasTable('riwayat_pelanggaran')) {
            Schema::create('riwayat_pelanggaran', function (Blueprint $table) {
                $table->id('id_riwayat');
                $table->unsignedBigInteger('id_organisasi');
                $table->unsignedBigInteger('id_sanksi')->nullable();
                $table->unsignedBigInteger('id_laporan')->nullable();
                $table->unsignedBigInteger('id_pengguna_admin')->nullable();
                $table->string('jenis', 50);
                $table->string('tingkat', 20);
                $table->text('keterangan')->nullable();
                $table->timestamp('dicatat_pada')->nullable();

                $table->foreign('id_organisasi')
                    ->references('id_organisasi')
                    ->on('organisasi')
                    ->onDelete('cascade');

                $table->foreign('id_sanksi')
                    ->references('id_sanksi')
                    ->on('sanksi_akun')
                    ->onDelete('set null');

                $table->foreign('id_laporan')
                    ->references('id_laporan')
                    ->on('laporan_konten')
                    ->onDelete('set null');

                $table->foreign('id_pengguna_admin')
                    ->references('id_pengguna')
                    ->on('pengguna')
                    ->onDelete('set null');
            });
        }

        if (! Schema::hasTable('pembatasan_fitur')) {
            Schema::create('pembatasan_fitur', function (Blueprint $table) {
                $table->id('id_pembatasan');
                $table->unsignedBigInteger('id_organisasi');
                $table->unsignedBigInteger('id_riwayat');
                $table->unsignedBigInteger('id_sanksi')->nullable();
                $table->string('fitur', 100);
                $table->integer('jangka_waktu');
                $table->dateTime('berlaku_sampai')->nullable();
                $table->boolean('aktif')->default(true);
                $table->timestamp('dibuat_pada')->nullable();
                $table->timestamp('diperbarui_pada')->nullable();

                $table->foreign('id_organisasi')
                    ->references('id_organisasi')
                    ->on('organisasi')
                    ->onDelete('cascade');

                $table->foreign('id_riwayat')
                    ->references('id_riwayat')
                    ->on('riwayat_pelanggaran')
                    ->onDelete('cascade');

                $table->foreign('id_sanksi')
                    ->references('id_sanksi')
                    ->on('sanksi_akun')
                    ->onDelete('set null');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('pembatasan_fitur');
        Schema::dropIfExists('riwayat_pelanggaran');
        Schema::dropIfExists('sanksi_akun');
        Schema::dropIfExists('pengaturan');

        if (Schema::hasTable('pengguna') && Schema::hasColumn('pengguna', 'wajib_pernyataan')) {
            Schema::table('pengguna', function (Blueprint $table) {
                $table->dropColumn('wajib_pernyataan');
            });
        }
    }
};