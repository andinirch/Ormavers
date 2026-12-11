<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('event') && ! Schema::hasColumn('event', 'status_moderasi')) {
            Schema::table('event', function (Blueprint $table) {
                $table->string('status_moderasi', 30)
                    ->default('aktif')
                    ->after('jangkauan_publikasi');
            });
        }

        if (Schema::hasTable('portofolio') && ! Schema::hasColumn('portofolio', 'status_moderasi')) {
            Schema::table('portofolio', function (Blueprint $table) {
                $table->string('status_moderasi', 30)
                    ->default('aktif')
                    ->after('youtube_url');
            });
        }

        if (Schema::hasTable('notifikasi') && ! Schema::hasColumn('notifikasi', 'id_portofolio')) {
            Schema::table('notifikasi', function (Blueprint $table) {
                $table->unsignedBigInteger('id_portofolio')
                    ->nullable()
                    ->after('id_event');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('notifikasi') && Schema::hasColumn('notifikasi', 'id_portofolio')) {
            Schema::table('notifikasi', function (Blueprint $table) {
                $table->dropColumn('id_portofolio');
            });
        }

        if (Schema::hasTable('portofolio') && Schema::hasColumn('portofolio', 'status_moderasi')) {
            Schema::table('portofolio', function (Blueprint $table) {
                $table->dropColumn('status_moderasi');
            });
        }

        if (Schema::hasTable('event') && Schema::hasColumn('event', 'status_moderasi')) {
            Schema::table('event', function (Blueprint $table) {
                $table->dropColumn('status_moderasi');
            });
        }
    }
};