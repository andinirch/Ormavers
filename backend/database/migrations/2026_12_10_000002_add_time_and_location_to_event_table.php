<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event', function (Blueprint $table) {
            $table->time('start_time')->nullable()->after('tanggal_event');
            $table->time('end_time')->nullable()->after('start_time');
            $table->string('location_name', 255)->nullable()->after('end_time');
            $table->decimal('latitude', 10, 7)->nullable()->after('location_name');
            $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
        });
    }

    public function down(): void
    {
        Schema::table('event', function (Blueprint $table) {
            $table->dropColumn([
                'start_time',
                'end_time',
                'location_name',
                'latitude',
                'longitude',
            ]);
        });
    }
};
