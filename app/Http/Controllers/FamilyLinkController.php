<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FamilyLinkController extends Controller
{
    public function store(Request $request, int $parent): RedirectResponse
    {
        $request->validate(['student_id' => ['required', 'numeric', 'integer', 'min:1']]);

        return $this->changeLink($request->user(), $parent, $request->integer('student_id'), link: true);
    }

    public function destroy(Request $request, int $parent, int $student): RedirectResponse
    {
        return $this->changeLink($request->user(), $parent, $student, link: false);
    }

    private function changeLink(User $actor, int $parentId, int $studentId, bool $link): RedirectResponse
    {
        $message = DB::transaction(function () use ($actor, $parentId, $studentId, $link) {
            // Use the same lock order as account edits to keep roles and access stable.
            $accounts = User::where('school_id', $actor->school_id)
                ->whereKey([$actor->id, $parentId, $studentId])
                ->orderBy('id')->lockForUpdate()->get(['id', 'role', 'active']);
            $admin = $accounts->find($actor->id);
            $parent = $accounts->find($parentId);
            $student = $accounts->find($studentId);

            abort_unless($admin?->active && $admin->role === 'admin', 403);
            abort_unless($parent && $parent->role === 'parent', 404);

            if (! $link) {
                abort_unless($student?->role === 'student', 404);
                $removed = $parent->children()->detach($studentId);
                abort_unless($removed === 1, 404);

                return 'Family link removed.';
            }

            if (! $parent->active) {
                throw ValidationException::withMessages(['student_id' => 'Activate the parent account before linking a child.']);
            }
            if (! $student?->active || $student->role !== 'student') {
                throw ValidationException::withMessages(['student_id' => 'Choose an active student at this school.']);
            }
            if ($parent->children()->whereKey($studentId)->exists()) {
                throw ValidationException::withMessages(['student_id' => 'This child is already linked to this parent.']);
            }

            $parent->children()->attach($studentId);

            return 'Child linked to parent.';
        }, 3);

        return back()->with('success', $message);
    }
}
