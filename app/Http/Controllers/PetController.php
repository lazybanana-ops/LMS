<?php

namespace App\Http\Controllers;

use App\Learning\StudentPet;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PetController extends Controller
{
    public function __invoke(Request $request, StudentPet $pet): RedirectResponse
    {
        $student = $request->user();
        $owner = $pet->owner($student);
        $points = $pet->points($student);
        $unlocked = array_filter(StudentPet::ACCESSORIES, fn ($cost) => $cost <= $points);
        $profile = $request->validate([
            'species' => ['required', 'string', Rule::in(['cat', 'dog', 'bunny'])],
            'name' => ['required', 'string', Rule::in(['Sunny', 'Pip', 'Mochi', 'Coco', 'Bean', 'Bubbles'])],
            'color' => ['required', 'string', Rule::in(['honey', 'peach', 'lilac', 'mint'])],
            'accessory' => ['present', 'nullable', 'string', Rule::in(array_keys($unlocked))],
        ], ['accessory.in' => 'Earn more points to wear this item.']);

        DB::table('student_pets')->upsert([
            ...$owner, ...$profile, 'created_at' => now(), 'updated_at' => now(),
        ], array_keys($owner), ['species', 'name', 'color', 'accessory', 'updated_at']);

        return to_route('my-pet');
    }
}
