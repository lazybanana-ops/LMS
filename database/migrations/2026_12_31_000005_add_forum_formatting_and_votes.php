<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('forum_posts', function (Blueprint $table) {
            $table->json('rich_body')->nullable();
            // parent_id always identifies the discussion. This points at the specific comment.
            $table->foreignId('reply_to_id')->nullable()->constrained('forum_posts')->nullOnDelete();
            $table->index(['reply_to_id', 'id']);
        });

        Schema::create('forum_votes', function (Blueprint $table) {
            $table->foreignId('post_id')->constrained('forum_posts')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->tinyInteger('value');
            $table->primary(['post_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('forum_votes');
        Schema::table('forum_posts', function (Blueprint $table) {
            $table->dropIndex(['reply_to_id', 'id']);
            $table->dropConstrainedForeignId('reply_to_id');
            $table->dropColumn('rich_body');
        });
    }
};
