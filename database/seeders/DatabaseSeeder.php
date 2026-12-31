<?php

namespace Database\Seeders;

use App\Models\School;
use App\Models\User;
use Faker\Factory as Faker;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        DB::transaction(fn () => $this->seedDemoSchool());
    }

    private function seedDemoSchool(): void
    {
        $faker = Faker::create();
        $school = School::firstOrCreate(
            ['name' => 'Demo School'],
            ['address' => $faker->address()],
        );

        // Only extend the original four-account demo or a fresh installation.
        if ($school->academicYears()->exists()
            || $school->users()->where('active', false)->exists()
            || $school->users()->select('role')->groupBy('role')->havingRaw('count(*) > 1')->exists()) {
            if ($school->name === 'Demo School') {
                app(ClassBoardExamplesSeeder::class)->run($school);
            }

            return;
        }

        foreach (User::ROLES as $role) {
            if ($school->users()->where('role', $role)->exists()) {
                continue;
            }

            User::factory()->create([
                'name' => $faker->name(),
                'email' => $faker->unique()->safeEmail(),
                'school_id' => $school->id,
                'role' => $role,
                'password' => 'welcome123!',
            ]);
        }

        app(SampleSchoolSeeder::class)->run($school);
    }
}
