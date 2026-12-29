<?php

namespace App\Http\Controllers;

use App\Models\School;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

abstract class SchoolWriteController extends Controller
{
    /**
     * Serialize structural edits within a school, including date and roster checks.
     *
     * @param  Closure(School): string  $edit
     */
    protected function changeSchool(Request $request, Closure $edit): RedirectResponse
    {
        $message = DB::transaction(function () use ($request, $edit) {
            $school = School::query()->lockForUpdate()->findOrFail($request->user()->school_id);

            return $edit($school);
        }, 3);

        return back()->with('success', $message);
    }
}
