<?php

namespace App\Learning;

use App\Models\AcademicYear;
use App\Models\Section;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as Query;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ClassGames
{
    public function __construct(private LearningMaps $maps) {}

    private function year(User $viewer, bool $lock = false): ?AcademicYear
    {
        abort_unless($viewer->active && $viewer->school_id && in_array($viewer->role, ['student', 'teacher'], true), 403);

        return AcademicYear::where('school_id', $viewer->school_id)->when($lock, fn ($q) => $q->sharedLock())
            ->where('is_current', true)->first(['id', 'name']);
    }

    /** @return Builder<Section> */
    private function sections(User $viewer, AcademicYear $year): Builder
    {
        if ($viewer->role === 'teacher') {
            return $this->maps->assignedSections($viewer, $year);
        }

        return Section::where('school_id', $viewer->school_id)
            ->where('academic_year_id', $year->id)
            ->whereHas('students', fn ($q) => $q->whereKey($viewer->id));
    }

    /** @return array<string, mixed> */
    public function forViewer(Request $request): array
    {
        $viewer = $request->user();
        $year = $this->year($viewer);
        $filters = $request->validate(['section' => 'sometimes|integer|min:1']);
        $sections = $year ? $this->sections($viewer, $year)->orderBy('grade')->orderBy('name')
            ->get(['id', 'grade', 'name', 'academic_year_id']) : collect();
        $section = isset($filters['section'])
            ? $sections->firstWhere('id', $filters['section']) ?? abort(404)
            : $sections->first();

        $best = $section && $viewer->role === 'student'
            ? $this->rounds($section, $viewer)->where('answered', MiniGames::LENGTH)
                ->groupBy('game')->selectRaw('game, max(score) as best')->pluck('best', 'game')
            : [];

        return [
            'year' => $year,
            'sections' => $sections,
            'section' => $section,
            'length' => MiniGames::LENGTH,
            'best' => $best,
            'challenge' => $section ? $this->challenge($section, $viewer) : null,
        ];
    }

    // Serialize answers and challenge changes for one classroom, including the final star.
    public function lockSection(User $viewer, int|Query $section): Section
    {
        $year = $this->year($viewer, lock: true) ?? abort(404);

        return $this->sections($viewer, $year)->whereIn('sections.id', is_int($section) ? [$section] : $section)
            ->lockForUpdate()->firstOrFail();
    }

    public function rounds(Section $section, User $student): Query
    {
        return DB::table('game_rounds')->where('section_id', $section->id)
            ->where('academic_year_id', $section->academic_year_id)->where('student_id', $student->id);
    }

    public function challenges(Section $section): Query
    {
        return DB::table('class_challenges')->where('section_id', $section->id)
            ->where('academic_year_id', $section->academic_year_id);
    }

    /** @return array<string, mixed>|null */
    public function challenge(Section $section, User $viewer): ?array
    {
        $challenge = $this->challenges($section)->latest('id')->first();
        if (! $challenge) {
            return null;
        }

        $totals = DB::table('game_rounds')->where('challenge_id', $challenge->id)->where('stars', '>', 0)
            ->selectRaw('sum(stars) as stars, count(distinct student_id) as contributors')
            ->selectRaw('sum(case when student_id = ? then stars else 0 end) as mine', [$viewer->id])->first();
        $stars = (int) $totals->stars;

        return [
            'id' => $challenge->id,
            'title' => $challenge->title,
            'target' => $challenge->target,
            'stars' => $stars,
            'contributors' => (int) $totals->contributors,
            'mine' => (int) $totals->mine,
            'status' => $stars >= $challenge->target ? 'completed' : ($challenge->ended_at ? 'ended' : 'active'),
        ];
    }
}
