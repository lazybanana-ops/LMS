<?php

use App\Http\Controllers\CampusController;
use App\Http\Controllers\ClassPostController;
use App\Http\Controllers\FamilyDirectoryController;
use App\Http\Controllers\ForumController;
use App\Http\Controllers\GameController;
use App\Http\Controllers\PeopleController;
use App\Http\Controllers\PetController;
use App\Http\Controllers\ProgressController;
use App\Http\Controllers\ScheduleController;
use App\Http\Middleware\SchoolAdmin;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route(auth()->check() ? 'dashboard' : 'login'))->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/dashboard', [CampusController::class, 'overview'])->name('dashboard');
    Route::get('/sections', [CampusController::class, 'sectionList'])->name('sections');
    Route::get('/sections/{section}', [CampusController::class, 'section'])->name('roster');
    Route::get('/subjects', [CampusController::class, 'subjects'])->name('subjects');
    Route::get('/subjects/{subject}', [CampusController::class, 'subject'])->whereNumber('subject')->name('subject');
    Route::post('/subjects/{subject}/forum', [ForumController::class, 'store'])->whereNumber('subject')->name('forum.store');
    Route::post('/subjects/{subject}/forum/{thread}/replies', [ForumController::class, 'reply'])
        ->whereNumber(['subject', 'thread'])->name('forum.reply');
    Route::put('/subjects/{subject}/forum/{post}/vote', [ForumController::class, 'vote'])
        ->whereNumber(['subject', 'post'])->name('forum.vote');
    Route::delete('/subjects/{subject}/forum/{post}', [ForumController::class, 'destroy'])
        ->whereNumber(['subject', 'post'])->name('forum.destroy');

    foreach (['announcements', 'materials', 'quizzes'] as $kind) {
        Route::get('/'.$kind, [CampusController::class, 'board'])->defaults('kind', $kind)->name($kind);
        Route::post('/'.$kind, [ClassPostController::class, 'store'])->defaults('kind', $kind)->name($kind.'.store');
    }
    Route::get('/class-posts/{post}/files/{index}', [ClassPostController::class, 'download'])
        ->whereNumber(['post', 'index'])->name('class-posts.download');
    Route::delete('/class-posts/{post}', [ClassPostController::class, 'destroy'])->whereNumber('post')->name('class-posts.destroy');
    Route::patch('/class-posts/{post}/subject', [ClassPostController::class, 'assignSubject'])->whereNumber('post')->name('class-posts.subject');
    Route::post('/quizzes/{quiz}/submit', [ClassPostController::class, 'submit'])->whereNumber('quiz')->name('quizzes.submit');

    Route::get('/learning-maps', [CampusController::class, 'maps'])->name('learning-maps');
    Route::patch('/learning-maps/progress', ProgressController::class)->name('learning-maps.progress');

    Route::get('/games', [CampusController::class, 'games'])->name('games');
    Route::post('/games/challenges', [GameController::class, 'createChallenge'])->name('games.challenges.store');
    Route::patch('/games/challenges/{challenge}/end', [GameController::class, 'endChallenge'])->whereNumber('challenge')->name('games.challenges.end');
    Route::post('/games/rounds', [GameController::class, 'play'])->name('games.rounds.store');
    Route::post('/games/rounds/{round}/answers', [GameController::class, 'answer'])->whereNumber('round')->name('games.rounds.answer');

    Route::get('/my-pet', [CampusController::class, 'pet'])->name('my-pet');
    Route::put('/my-pet', PetController::class)->name('my-pet.save');

    Route::middleware(SchoolAdmin::class)->group(function () {
        Route::get('/school', [CampusController::class, 'school'])->name('school');
        Route::get('/academic-years', [CampusController::class, 'calendar'])->name('academic-years');
        Route::get('/people', [CampusController::class, 'people'])->name('people');
        Route::post('/people', [PeopleController::class, 'store'])->name('people.store');
        Route::match(['patch', 'delete'], '/people', [PeopleController::class, 'bulk'])->name('people.bulk');
        Route::post('/people/import', [PeopleController::class, 'import'])->name('people.import');
        Route::patch('/people/{user}', [PeopleController::class, 'update'])->name('people.update');
        Route::get('/people/{parent}/children', FamilyDirectoryController::class)->whereNumber('parent')->name('families');
        Route::patch('/competencies/{competency}/period', ScheduleController::class)->whereNumber('competency')->name('competencies.period');
        require __DIR__.'/families.php';
        require __DIR__.'/structure.php';
    });
});

require __DIR__.'/settings.php';
