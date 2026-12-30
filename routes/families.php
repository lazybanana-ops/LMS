<?php

use App\Http\Controllers\FamilyLinkController;
use Illuminate\Support\Facades\Route;

Route::post('people/{parent}/children', [FamilyLinkController::class, 'store'])
    ->whereNumber('parent')->name('families.store');
Route::delete('people/{parent}/children/{student}', [FamilyLinkController::class, 'destroy'])
    ->whereNumber(['parent', 'student'])->name('families.destroy');
