<?php

namespace App\Http\Controllers;

use App\Models\School;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class SchoolController extends SchoolWriteController
{
    public function update(Request $request): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request) {
            $school->update($request->validate([
                'name' => ['required', 'string', 'max:255'],
                'address' => ['nullable', 'string', 'max:255'],
                'timezone' => ['required', 'timezone'],
            ]));

            return 'School settings saved.';
        });
    }
}
