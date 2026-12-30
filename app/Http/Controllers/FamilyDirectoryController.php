<?php

namespace App\Http\Controllers;

use App\Models\School;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FamilyDirectoryController extends Controller
{
    private const COLUMNS = ['id', 'name', 'email', 'role', 'active'];

    public function __invoke(Request $request, int $parent): Response
    {
        $school = School::findOrFail($request->user()->school_id);
        $account = $school->users()->where('role', 'parent')->findOrFail($parent, self::COLUMNS);
        $request->validate(['search' => ['nullable', 'string', 'max:100']]);
        $search = trim((string) $request->input('search', ''));

        $students = User::where('school_id', $school->id)
            ->where('role', 'student')
            ->orderBy('name')->orderBy('id');
        $linked = fn ($query) => $query->whereKey($account->id);
        $children = (clone $students)->whereHas('parents', $linked)
            ->paginate(10, self::COLUMNS, 'linked')->withQueryString();

        $candidates = null;
        if ($account->active) {
            $pattern = '%'.mb_strtolower($search).'%';
            $candidates = $students->where('active', true)->whereDoesntHave('parents', $linked)
                ->when($search !== '', fn ($query) => $query->where(
                    fn ($filter) => $filter->whereRaw('lower(name) like ?', [$pattern])
                        ->orWhereRaw('lower(email) like ?', [$pattern])
                ))
                ->paginate(10, self::COLUMNS)->withQueryString();
        }

        return Inertia::render('dashboard', [
            'screen' => 'families',
            'school' => $school,
            'success' => $request->session()->get('success'),
            'family' => [
                'parent' => $account,
                'children' => $children,
                'candidates' => $candidates,
                'search' => $search,
            ],
        ]);
    }
}
