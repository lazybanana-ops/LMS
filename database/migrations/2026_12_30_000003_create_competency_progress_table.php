<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('competency_progress', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academic_year_id')->constrained()->restrictOnDelete();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('competency_id')->constrained()->restrictOnDelete();
            $table->foreignId('teacher_id')->constrained('users')->restrictOnDelete();
            $table->string('status', 20);
            $table->timestamps();

            // A move between sections in the same year keeps the student's progress.
            $table->unique(['academic_year_id', 'student_id', 'competency_id'], 'progress_per_student_year');
            $table->index('competency_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('competency_progress');
    }
};
