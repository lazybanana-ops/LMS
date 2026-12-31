<?php

namespace App\Console\Commands;

use App\Models\School;
use App\Models\User;
use Database\Seeders\SampleSchoolSeeder;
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
                app(SampleSchoolSeeder::class)->run($school);
            }
        });

        $this->info("Administrator $email created. Change the temporary password in Settings → Security.");
        $this->line($password);

        return self::SUCCESS;
    }
}
