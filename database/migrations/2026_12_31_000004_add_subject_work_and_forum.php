<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('class_posts', function (Blueprint $table) {
            $table->foreignId('subject_id')->nullable()->constrained()->nullOnDelete();
            $table->index(['subject_id', 'id']);
        });

        Schema::create('forum_posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->restrictOnDelete();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subject_id')->constrained()->restrictOnDelete();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('forum_posts')->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('author_role', 20);
            $table->string('title', 150)->nullable();
            $table->text('message');
            $table->timestamp('created_at');
            $table->index(['subject_id', 'section_id', 'parent_id', 'id']);
            $table->index(['parent_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('forum_posts');
        Schema::table('class_posts', function (Blueprint $table) {
            $table->dropIndex(['subject_id', 'id']);
            $table->dropConstrainedForeignId('subject_id');
        });
    }
};
