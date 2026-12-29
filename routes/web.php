<?php

use App\Http\Controllers\CampusController;
use App\Http\Controllers\PeopleController;
use App\Http\Middleware\SchoolAdmin;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route(auth()->check() ? 'dashboard' : 'login'))->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/dashboard', [CampusController::class, 'overview'])->name('dashboard');
    Route::get('/sections', [CampusController::class, 'sectionList'])->name('sections');
    Route::get('/sections/{section}', [CampusController::class, 'section'])->name('roster');
    Route::get('/subjects', [CampusController::class, 'subjects'])->name('subjects');

    Route::middleware(SchoolAdmin::class)->group(function () {
        Route::get('/school', [CampusController::class, 'school'])->name('school');
        Route::get('/academic-years', [CampusController::class, 'calendar'])->name('academic-years');
        Route::get('/people', [CampusController::class, 'people'])->name('people');
        Route::post('/people', [PeopleController::class, 'store'])->name('people.store');
        Route::post('/people/import', [PeopleController::class, 'import'])->name('people.import');
        Route::patch('/people/{user}', [PeopleController::class, 'update'])->name('people.update');
        require __DIR__.'/structure.php';
    });
});

require __DIR__.'/settings.php';
