<?php

namespace App\Console\Commands;

use App\Models\School;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class CreateSchool extends Command
{
    protected $signature = 'school:create {school} {email} {--name=Administrator} {--sample}';

    protected $description = 'Create a school and its first administrator with a random password';

    public function handle(): int
    {
        $email = strtolower(trim($this->argument('email')));
        $validator = Validator::make(['email' => $email, 'school' => $this->argument('school'), 'name' => $this->option('name')], [
            'email' => 'required|email|max:255|unique:users,email',
            'school' => 'required|string|max:255',
            'name' => 'required|string|max:255',
        ]);
        if ($validator->fails()) {
            $this->error($validator->errors()->first());

            return self::FAILURE;
        }
        if ($this->option('sample') && ! app()->environment(['local', 'testing'])) {
            $this->error('Sample data is available only in local and testing environments.');

            return self::FAILURE;
        }

        $password = Str::password(18, symbols: false);
        DB::transaction(function () use ($email, $password) {
            $school = School::create(['name' => $this->argument('school')]);
            User::forceCreate([
                'school_id' => $school->id, 'email' => $email, 'name' => $this->option('name'),
                'role' => 'admin', 'active' => true, 'password' => $password, 'email_verified_at' => now(),
            ]);
            if ($this->option('sample')) {
                $this->populate($school);
            }
        });

        $this->info("Administrator $email created. Change the temporary password in Settings → Security.");
        $this->line($password);

        return self::SUCCESS;
    }

    private function populate(School $school): void
    {
        $start = now()->subMonths(6)->startOfYear()->addMonths(6);
        $year = $school->academicYears()->create([
            'name' => $start->year.'–'.$start->addYear()->year, 'is_current' => true,
            'starts_on' => $start->toDateString(), 'ends_on' => $start->addYear()->subDay()->toDateString(),
        ]);
        foreach (range(0, 3) as $i) {
            $year->gradingPeriods()->create([
                'name' => 'Quarter '.($i + 1), 'starts_on' => $start->addMonths($i * 3)->toDateString(),
                'ends_on' => $start->addMonths($i * 3 + 3)->subDay()->toDateString(),
            ]);
        }
        $teachers = ['Sam Rivera', 'Olivia Lim', 'Avery Santos', 'Mira Lee', 'Lucas Tan', 'Alex Garcia'];
        $names = ['Maple', 'Willow', 'Cedar', 'Aspen', 'Birch', 'Oak'];
        foreach ($names as $i => $name) {
            $grade = $i + 1;
            $section = $school->sections()->create(['academic_year_id' => $year->id, 'name' => $name, 'grade' => $grade]);
            $teacher = User::factory()->create(['school_id' => $school->id, 'name' => $teachers[$i], 'role' => 'teacher',
                'email' => "teacher$grade.$school->id@example.test", 'password' => Str::random(36)]);
            $section->teachers()->attach($teacher);
            foreach (range(1, [12, 16, 14, 18, 11, 15][$i]) as $j) {
                $student = User::factory()->create(['school_id' => $school->id, 'role' => 'student',
                    'email' => "student$grade.$j.$school->id@example.test", 'password' => Str::random(36)]);
                $section->students()->attach($student);
            }
            foreach (['Mathematics' => 'MATH', 'English' => 'ENG', 'Science' => 'SCI'] as $subject => $code) {
                $school->subjects()->create(['name' => $subject, 'code' => $code.$grade, 'grade' => $grade]);
            }
        }
    }
}
