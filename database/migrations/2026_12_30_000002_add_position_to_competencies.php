<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('competencies', function (Blueprint $table) {
            $table->unsignedInteger('position')->default(1);
            $table->index(['subject_id', 'position', 'id']);
        });

        // Keep the original creation order when adopting existing subjects.
        $competencies = DB::table('competencies')->select('id', 'subject_id')
            ->orderBy('subject_id')->orderBy('id')->lazy();
        $subjectId = null;
        $position = 0;
        foreach ($competencies as $competency) {
            if ($subjectId !== $competency->subject_id) {
                $subjectId = $competency->subject_id;
                $position = 0;
            }
            DB::table('competencies')->where('id', $competency->id)->update(['position' => ++$position]);
        }
    }

    public function down(): void
    {
        Schema::table('competencies', function (Blueprint $table) {
            $table->dropIndex(['subject_id', 'position', 'id']);
            $table->dropColumn('position');
        });
    }
};
