<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_pets', function (Blueprint $table) {
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->primary(['school_id', 'student_id']);
            $table->string('species', 16);
            $table->string('name', 16);
            $table->string('color', 16);
            $table->string('accessory', 16)->nullable();
            $table->timestamps();
        });

        Schema::create('pet_rewards', function (Blueprint $table) {
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->string('source', 8);
            // A reward survives corrections and the removal of its year, goal or round.
            $table->unsignedBigInteger('academic_year_id');
            $table->unsignedBigInteger('activity_id');
            $table->primary(['school_id', 'student_id', 'source', 'academic_year_id', 'activity_id'], 'pet_reward_once');
        });

        $columns = ['school_id', 'student_id', 'source', 'academic_year_id', 'activity_id'];
        DB::table('pet_rewards')->insertUsing($columns, DB::table('game_rounds as r')
            ->join('sections as s', 's.id', 'r.section_id')
            ->join('academic_years as y', 'y.id', 'r.academic_year_id')
            ->join('users as u', 'u.id', 'r.student_id')
            ->whereColumn('s.school_id', 'y.school_id')->whereColumn('u.school_id', 'y.school_id')
            ->where('u.role', 'student')->where('r.answered', 5)
            ->selectRaw("y.school_id, r.student_id, 'round', r.academic_year_id, r.id"));

        DB::table('pet_rewards')->insertUsing($columns, DB::table('competency_progress as p')
            ->join('competencies as c', 'c.id', 'p.competency_id')
            ->join('subjects as s', 's.id', 'c.subject_id')
            ->join('academic_years as y', 'y.id', 'p.academic_year_id')
            ->join('users as u', 'u.id', 'p.student_id')
            ->whereColumn('s.school_id', 'y.school_id')->whereColumn('u.school_id', 'y.school_id')
            ->where('u.role', 'student')->where('p.status', 'mastered')
            ->selectRaw("y.school_id, p.student_id, 'goal', p.academic_year_id, p.competency_id"));
    }

    public function down(): void
    {
        Schema::dropIfExists('pet_rewards');
        Schema::dropIfExists('student_pets');
    }
};
