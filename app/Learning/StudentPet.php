<?php

namespace App\Learning;

use App\Models\Section;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class StudentPet
{
    public const ACCESSORIES = ['scarf' => 1, 'glasses' => 3, 'flower' => 5, 'crown' => 8];

    private const ABILITIES = ['hop' => 0, 'spin' => 2, 'rainbow' => 6];

    /** @return array{school_id: int, student_id: int} */
    public function owner(User $student): array
    {
        abort_unless($student->role === 'student' && $student->active && $student->school_id, 403);

        return ['school_id' => $student->school_id, 'student_id' => $student->id];
    }

    /** @param 'goal'|'round' $source */
    public function award(User $student, string $source, int $year, int $activity): void
    {
        DB::table('pet_rewards')->insertOrIgnore([
            ...$this->owner($student), 'source' => $source,
            'academic_year_id' => $year, 'activity_id' => $activity,
        ]);
    }

    public function points(User $student): int
    {
        return DB::table('pet_rewards')->where($this->owner($student))->count();
    }

    /** @return array<string, mixed> */
    public function forViewer(User $student): array
    {
        $owner = $this->owner($student);
        $profile = DB::table('student_pets')->where($owner)->first(['species', 'name', 'color', 'accessory']);
        $rewards = DB::table('pet_rewards')->where($owner);
        $counts = (clone $rewards)->selectRaw('source, count(*) as total')->groupBy('source')->pluck('total', 'source');
        $rounds = (int) ($counts['round'] ?? 0);
        $mastered = (int) ($counts['goal'] ?? 0);
        $scores = DB::table('game_rounds')->where('student_id', $student->id)
            ->whereIn('id', $rewards->where('source', 'round')->select('activity_id'))
            ->latest('updated_at')->latest('id')->limit(2)->pluck('score');
        $canPlay = Section::where('school_id', $student->school_id)
            ->whereHas('academicYear', fn ($q) => $q->where('school_id', $student->school_id)->where('is_current', true))
            ->whereHas('students', fn ($q) => $q->whereKey($student->id))->exists();

        return [
            'profile' => $profile,
            'points' => $rounds + $mastered,
            'rounds' => $rounds,
            'mastered' => $mastered,
            'accessories' => self::ACCESSORIES,
            'abilities' => self::ABILITIES,
            'canPlay' => $canPlay,
            'cheers' => (new PetBuddy)->cheers($rounds, $mastered, $scores[0] ?? null, $scores[1] ?? null),
        ];
    }
}
