<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('class_posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->restrictOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('author_role', 20);
            $table->string('kind', 20);
            $table->string('audience', 12);
            // Losing the last section must never turn a post into a school-wide broadcast.
            $table->boolean('school_wide');
            $table->foreignId('academic_year_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 150);
            $table->text('message')->nullable();
            $table->json('attachments');
            $table->json('questions');
            $table->timestamps();
            $table->index(['school_id', 'kind', 'id']);
        });

        Schema::create('class_post_section', function (Blueprint $table) {
            $table->foreignId('class_post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->primary(['class_post_id', 'section_id']);
            $table->index('section_id');
        });

        Schema::create('quiz_submissions', function (Blueprint $table) {
            $table->foreignId('class_post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('score');
            $table->timestamp('submitted_at');
            $table->primary(['class_post_id', 'student_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_submissions');
        Schema::dropIfExists('class_post_section');
        Schema::dropIfExists('class_posts');
    }
};
