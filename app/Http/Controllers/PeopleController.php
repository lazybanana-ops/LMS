<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-type NewAccount array{name: string, email: string, role: string, password: string, active?: bool}
 */
class PeopleController extends Controller
{
    private const CSV_HEADER = ['name', 'email', 'role', 'password'];

    public function store(Request $request): RedirectResponse
    {
        $this->normalizeEmail($request);
        $data = $request->validate($this->rules());

        try {
            $this->provision($request->user(), [
                'name' => $data['name'],
                'email' => $data['email'],
                'role' => $data['role'],
                'password' => $data['password'],
                'active' => $request->boolean('active', true),
            ]);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'This email is already in use.']);
        }

        return back()->with('success', 'Account created.');
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();
        abort_unless($actor->school_id && $actor->school_id === $user->school_id, 404);

        $this->normalizeEmail($request);
        $data = $request->validate($this->rules($user));
        if (! $request->filled('password')) {
            unset($data['password']);
        }

        try {
            DB::transaction(function () use ($actor, $user, $data) {
                $target = $this->lockAccounts($actor, [$user->id])->firstOrFail();
                $this->applyChanges($actor, $target, $data);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'This email is already in use.']);
        }

        return back()->with('success', 'Account updated.');
    }

    public function bulk(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $delete = $request->isMethod('delete');
        $data = $request->validate([
            'ids' => ['required', 'array', 'list', 'min:1', 'max:50'],
            'ids.*' => ['required', 'integer', 'min:1', 'distinct', Rule::notIn([$actor->id])],
            ...($delete ? [] : [
                'role' => ['required_without:active', 'string', Rule::in(User::ROLES)],
                'active' => ['required_without:role', 'boolean'],
            ]),
        ], [
            'ids.*.not_in' => 'You cannot include your own account.',
            'role.required_without' => 'Choose a role or account status.',
            'active.required_without' => 'Choose a role or account status.',
        ]);
        $ids = $data['ids'];
        unset($data['ids']);

        DB::transaction(function () use ($actor, $ids, $delete, $data) {
            $accounts = $this->lockAccounts($actor, $ids);
            if ($delete) {
                $this->ensureDeletable($ids);
            }
            foreach ($accounts as $account) {
                if ($delete) {
                    $this->revokeAccess($account);
                    $account->delete();
                } else {
                    $this->applyChanges($actor, $account, $data);
                }
            }
        });

        return back()->with('success', $delete ? 'Selected accounts deleted.' : 'Selected accounts updated.');
    }

    /**
     * @param  list<int>  $ids
     * @return Collection<int, User>
     */
    private function lockAccounts(User $actor, array $ids)
    {
        // Lock the acting admin too so simultaneous changes cannot remove every admin.
        $accounts = User::where('school_id', $actor->school_id)
            ->whereKey([$actor->id, ...$ids])->orderBy('id')->lockForUpdate()->get();
        $admin = $accounts->find($actor->id);
        abort_unless($admin?->active && $admin->role === 'admin', 403);
        $targets = $accounts->only($ids);
        abort_unless($targets->count() === count($ids), 404);

        return $targets;
    }

    /** @param list<int> $ids */
    private function ensureDeletable(array $ids): void
    {
        foreach ([
            'enrollments' => ['student_id'],
            'section_teacher' => ['teacher_id'],
            'parent_student' => ['parent_id', 'student_id'],
            'competency_progress' => ['student_id', 'teacher_id'],
            'quiz_submissions' => ['student_id'],
            'game_rounds' => ['student_id'],
            'student_pets' => ['student_id'],
            'pet_rewards' => ['student_id'],
            'class_posts' => ['author_id'],
            'forum_posts' => ['author_id'],
            'forum_votes' => ['user_id'],
        ] as $table => $columns) {
            $query = DB::table($table);
            foreach ($columns as $column) {
                $query->orWhereIn($column, $ids);
            }
            if ($query->exists()) {
                throw ValidationException::withMessages([
                    'ids' => 'A selected account has school records or activity. No accounts were deleted. Use Edit selected to deactivate them instead.',
                ]);
            }
        }
    }

    /** @param array<string, mixed> $data */
    private function applyChanges(User $actor, User $target, array $data): void
    {
        $target->forceFill($data);

        if ($actor->is($target) && $target->isDirty(['role', 'active'])) {
            $field = $target->isDirty('role') ? 'role' : 'active';
            throw ValidationException::withMessages([$field => 'You cannot change your own role or status.']);
        }

        if ($target->isDirty('role') && (
            DB::table('enrollments')->where('student_id', $target->id)->exists()
            || DB::table('section_teacher')->where('teacher_id', $target->id)->exists()
        )) {
            throw ValidationException::withMessages(['role' => 'Remove this person from all sections before changing their role.']);
        }

        if ($target->isDirty('role') && ($target->children()->exists() || $target->parents()->exists())) {
            throw ValidationException::withMessages(['role' => 'Remove family links before changing this person’s role.']);
        }

        if ($target->isDirty('email')) {
            $target->email_verified_at = now();
        }
        if ($target->isDirty(['email', 'password', 'role', 'active'])) {
            $this->revokeAccess($target);
        }
        $target->save();
    }

    public function import(Request $request): RedirectResponse
    {
        $request->validate(['file' => ['required', 'file', 'extensions:csv', 'max:1024']]);
        $rows = $this->parseCsv($request->file('file'));

        try {
            DB::transaction(function () use ($rows, $request) {
                foreach ($rows as $row) {
                    $this->provision($request->user(), $row);
                }
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['file' => 'One or more emails are already in use. No accounts were imported.']);
        }

        return back()->with('success', count($rows).' accounts imported.');
    }

    /** @param NewAccount $data */
    private function provision(User $actor, array $data): void
    {
        abort_if($actor->school_id === null, 403);
        $person = new User;
        $person->forceFill($data);
        $person->school_id = $actor->school_id;
        $person->email_verified_at = now();
        $person->save();
    }

    private function revokeAccess(User $user): void
    {
        $user->setRememberToken(null);
        DB::table('password_reset_tokens')->where('email', $user->getOriginal('email'))->delete();
        if (config('session.driver') === 'database') {
            DB::connection(config('session.connection'))->table(config('session.table'))
                ->where('user_id', $user->id)->delete();
        }
    }

    private function normalizeEmail(Request $request): void
    {
        if (is_string($request->input('email'))) {
            $request->merge(['email' => Str::lower($request->input('email'))]);
        }
    }

    /** @return array<string, list<string|object>> */
    private function rules(?User $account = null): array
    {
        $presence = $account ? ['sometimes', 'required'] : ['required'];

        return [
            'name' => [...$presence, 'string', 'max:255'],
            'email' => ['bail', ...$presence, 'string', 'email', 'max:255', Rule::unique('users')->ignore($account?->id)],
            'role' => [...$presence, 'string', Rule::in(User::ROLES)],
            'active' => ['sometimes', 'boolean'],
            'password' => [
                'bail', $account ? 'nullable' : 'required', 'string',
                function ($attribute, $value, $fail) {
                    if (strlen($value) > 72 || str_contains($value, "\0")) {
                        $fail('Passwords must fit within 72 bytes and contain no null characters.');
                    }
                },
                Password::default(),
            ],
        ];
    }

    /** @return array<string, NewAccount> */
    private function parseCsv(UploadedFile $file): array
    {
        $stream = fopen($file->getPathname(), 'rb');
        if ($stream === false) {
            throw ValidationException::withMessages(['file' => 'The uploaded file could not be opened.']);
        }

        try {
            return $this->validateCsv($stream);
        } finally {
            fclose($stream);
        }
    }

    /**
     * @param  resource  $stream
     * @return array<string, NewAccount>
     */
    private function validateCsv($stream): array
    {
        if (fread($stream, 3) !== "\xEF\xBB\xBF") {
            rewind($stream);
        }
        $header = fgetcsv($stream, null, ',', '"', '');
        if ($header !== self::CSV_HEADER) {
            throw ValidationException::withMessages(['file' => 'Use the header name,email,role,password in this order.']);
        }

        $rows = [];
        $number = 1;
        while (($fields = fgetcsv($stream, null, ',', '"', '')) !== false) {
            $number++;
            if ($fields === [null]) {
                continue;
            }
            if (count($rows) >= 500) {
                throw ValidationException::withMessages(['file' => 'Import no more than 500 accounts at once.']);
            }
            if (count($fields) !== count(self::CSV_HEADER) || ! mb_check_encoding($fields, 'UTF-8')) {
                throw ValidationException::withMessages(['file' => "Row {$number} must have four UTF-8 fields."]);
            }
            $row = array_combine(self::CSV_HEADER, $fields);
            $row['name'] = trim($row['name']);
            $row['email'] = Str::lower(trim($row['email']));
            $row['role'] = trim($row['role']);
            if (isset($rows[$row['email']])) {
                throw ValidationException::withMessages(['file' => "Row {$number} repeats an email in this file."]);
            }

            $validator = Validator::make($row, $this->rules());
            if ($validator->fails()) {
                throw ValidationException::withMessages(['file' => "Row {$number}: ".$validator->errors()->first()]);
            }
            $rows[$row['email']] = $row;
        }

        if (! $rows) {
            throw ValidationException::withMessages(['file' => 'Add at least one account below the header.']);
        }

        return $rows;
    }
}
