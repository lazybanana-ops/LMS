<?php

namespace App\Http\Controllers;

use App\Learning\ClassGames;
use App\Learning\MiniGames;
use App\Learning\StudentPet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use stdClass;

class GameController extends Controller
{
    public function __construct(private ClassGames $games) {}

    public function createChallenge(Request $request): RedirectResponse
    {
        $teacher = $request->user();
        abort_unless($teacher->role === 'teacher', 403);
        $data = $request->validate([
            'section_id' => 'required|integer',
            'title' => 'required|string|max:80',
            'target' => 'required|integer|between:5,500',
        ]);

        DB::transaction(function () use ($teacher, $data) {
            $section = $this->games->lockSection($teacher, (int) $data['section_id']);
            if ($this->games->challenges($section)->whereNull('ended_at')->exists()) {
                throw ValidationException::withMessages(['section_id' => 'Finish the current challenge before starting another.']);
            }

            DB::table('class_challenges')->insert([
                ...$data, 'academic_year_id' => $section->academic_year_id,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }, 3);

        return back()->with('success', 'Class challenge started.');
    }

    public function endChallenge(Request $request, int $challenge): RedirectResponse
    {
        $teacher = $request->user();
        abort_unless($teacher->role === 'teacher', 403);
        DB::transaction(function () use ($teacher, $challenge) {
            $section = $this->games->lockSection($teacher, DB::table('class_challenges')
                ->select('section_id')->where('id', $challenge));
            $query = $this->games->challenges($section)->where('id', $challenge);
            $query->firstOrFail();
            $query->whereNull('ended_at')->update(['ended_at' => now(), 'updated_at' => now()]);
        }, 3);

        return back()->with('success', 'Class challenge ended.');
    }

    public function play(Request $request, MiniGames $generator): JsonResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);
        $data = $request->validate([
            'section_id' => 'required|integer',
            'game' => ['required', Rule::in(MiniGames::GAMES)],
        ]);

        return DB::transaction(function () use ($data, $student, $generator) {
            $section = $this->games->lockSection($student, (int) $data['section_id']);
            $challenge = $this->games->challenges($section)->whereNull('ended_at')->value('id');
            $round = $this->games->rounds($section, $student)
                ->where('game', $data['game'])->where('challenge_id', $challenge)
                ->whereNotNull('questions')->first();
            if (! $round) {
                $id = DB::table('game_rounds')->insertGetId([
                    'section_id' => $section->id, 'academic_year_id' => $section->academic_year_id,
                    'student_id' => $student->id, 'challenge_id' => $challenge, 'game' => $data['game'],
                    'questions' => json_encode($generator->round($data['game'], $section->grade), JSON_THROW_ON_ERROR),
                    'created_at' => now(), 'updated_at' => now(),
                ]);
                $round = $this->games->rounds($section, $student)->where('id', $id)->firstOrFail();
            }

            return $this->state($round);
        }, 3);
    }

    public function answer(Request $request, int $round, StudentPet $pet): JsonResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);
        $data = $request->validate([
            'index' => 'required|integer|min:0',
            'answer' => 'required|string|max:8',
        ]);

        return DB::transaction(function () use ($student, $round, $data, $pet) {
            $section = $this->games->lockSection($student, DB::table('game_rounds')
                ->select('section_id')->where('id', $round)->where('student_id', $student->id));
            $query = $this->games->rounds($section, $student)->where('id', $round);
            $play = $query->firstOrFail();
            abort_if(! $play->questions || $play->answered !== (int) $data['index'], 409);

            $question = json_decode($play->questions, true, flags: JSON_THROW_ON_ERROR)[$play->answered];
            $answer = $question['answer'];
            $correct = $answer === $data['answer'];
            $challenge = $correct && $play->challenge_id ? $this->games->challenge($section, $student) : null;
            $earned = $challenge && $challenge['id'] === $play->challenge_id && $challenge['status'] === 'active';
            if ($earned && $challenge['target'] === $challenge['stars'] + 1) {
                $this->games->challenges($section)->where('id', $challenge['id'])
                    ->update(['ended_at' => now(), 'updated_at' => now()]);
            }

            $play->answered++;
            $play->score += (int) $correct;
            $play->stars += (int) $earned;
            if ($play->answered === MiniGames::LENGTH) {
                $play->questions = null;
                $pet->award($student, 'round', $section->academic_year_id, $round);
            }
            $query->update([
                'answered' => $play->answered, 'score' => $play->score, 'stars' => $play->stars,
                'questions' => $play->questions, 'updated_at' => now(),
            ]);

            return $this->state($play, compact('correct', 'answer', 'earned'));
        }, 3);
    }

    /** @param array{correct: bool, answer: string, earned: bool}|null $feedback */
    private function state(stdClass $round, ?array $feedback = null): JsonResponse
    {
        $question = $round->questions ? json_decode($round->questions, true, flags: JSON_THROW_ON_ERROR)[$round->answered] : null;

        return response()->json([
            'id' => $round->id, 'game' => $round->game, 'index' => $round->answered,
            'score' => $round->score, 'stars' => $round->stars, 'challenge_id' => $round->challenge_id,
            'question' => $question ? ['prompt' => $question['prompt'], 'choices' => $question['choices']] : null,
            'feedback' => $feedback,
        ]);
    }
}
