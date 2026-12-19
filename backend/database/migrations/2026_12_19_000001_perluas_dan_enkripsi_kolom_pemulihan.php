<?php

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organisasi', function (Blueprint $table) {
            $table->text('tahun_berdiri')->nullable()->change();
        });

        Schema::table('profil_anggota', function (Blueprint $table) {
            $table->text('nama_ibu_kandung')->nullable()->change();
            $table->text('nama_restoran_favorit')->nullable()->change();
        });

        $this->enkripsiNilaiLama('organisasi', 'id_organisasi', 'tahun_berdiri');
        $this->enkripsiNilaiLama('profil_anggota', 'id_profil_anggota', 'nama_ibu_kandung');
        $this->enkripsiNilaiLama('profil_anggota', 'id_profil_anggota', 'nama_restoran_favorit');
    }

    public function down(): void
    {
        $this->dekripsiNilaiLama('organisasi', 'id_organisasi', 'tahun_berdiri');
        $this->dekripsiNilaiLama('profil_anggota', 'id_profil_anggota', 'nama_ibu_kandung');
        $this->dekripsiNilaiLama('profil_anggota', 'id_profil_anggota', 'nama_restoran_favorit');

        Schema::table('organisasi', function (Blueprint $table) {
            $table->unsignedSmallInteger('tahun_berdiri')->nullable()->change();
        });

        Schema::table('profil_anggota', function (Blueprint $table) {
            $table->string('nama_ibu_kandung', 100)->nullable()->change();
            $table->string('nama_restoran_favorit', 100)->nullable()->change();
        });
    }

    private function enkripsiNilaiLama(string $table, string $primaryKey, string $column): void
    {
        DB::table($table)
            ->select([$primaryKey, $column])
            ->whereNotNull($column)
            ->where($column, '!=', '')
            ->chunkById(100, function ($rows) use ($table, $primaryKey, $column) {
                foreach ($rows as $row) {
                    $value = (string) $row->{$column};

                    if ($value === '') {
                        continue;
                    }

                    try {
                        Crypt::decryptString($value);

                        continue;
                    } catch (DecryptException) {
                        // Nilai belum terenkripsi: aman untuk dienkripsi.
                    }

                    DB::table($table)
                        ->where($primaryKey, $row->{$primaryKey})
                        ->update([$column => Crypt::encryptString($value)]);
                }
            }, $primaryKey);
    }

    private function dekripsiNilaiLama(string $table, string $primaryKey, string $column): void
    {
        DB::table($table)
            ->select([$primaryKey, $column])
            ->whereNotNull($column)
            ->where($column, '!=', '')
            ->chunkById(100, function ($rows) use ($table, $primaryKey, $column) {
                foreach ($rows as $row) {
                    $value = (string) $row->{$column};

                    if ($value === '') {
                        continue;
                    }

                    try {
                        $plain = Crypt::decryptString($value);
                    } catch (DecryptException) {
                        continue;
                    }

                    DB::table($table)
                        ->where($primaryKey, $row->{$primaryKey})
                        ->update([$column => $plain]);
                }
            }, $primaryKey);
    }
};
