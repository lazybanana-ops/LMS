<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('class_challenges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->string('title', 80);
            $table->unsignedSmallInteger('target');
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
            $table->index(['section_id', 'academic_year_id', 'id']);
        });

        Schema::create('game_rounds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('challenge_id')->nullable()->constrained('class_challenges')->cascadeOnDelete();
            $table->string('game', 16);
            $table->json('questions')->nullable();
            $table->unsignedTinyInteger('answered')->default(0);
            $table->unsignedTinyInteger('score')->default(0);
            $table->unsignedTinyInteger('stars')->default(0);
            $table->timestamps();
            $table->index(['section_id', 'student_id', 'academic_year_id', 'game'], 'student_games');
            $table->index(['challenge_id', 'student_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_rounds');
        Schema::dropIfExists('class_challenges');
    }
};
