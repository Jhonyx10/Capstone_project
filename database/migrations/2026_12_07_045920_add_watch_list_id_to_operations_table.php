<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('operations', 'watch_list_id')) {
            return;
        }

        Schema::table('operations', function (Blueprint $table) {
            $table->foreignId('watch_list_id')
                ->nullable()
                ->after('status')
                ->constrained('watch_lists')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (! Schema::hasColumn('operations', 'watch_list_id')) {
            return;
        }

        Schema::table('operations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('watch_list_id');
        });
    }
};