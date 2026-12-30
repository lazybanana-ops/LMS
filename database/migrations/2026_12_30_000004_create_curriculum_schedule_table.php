<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('curriculum_schedule', function (Blueprint $table) {
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->foreignId('competency_id')->constrained()->cascadeOnDelete();
            $table->foreignId('grading_period_id')->constrained()->cascadeOnDelete();
            $table->primary(['academic_year_id', 'competency_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('curriculum_schedule');
    }
};
