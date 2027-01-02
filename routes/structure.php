<?php

use App\Http\Controllers\AcademicCalendarController;
use App\Http\Controllers\SchoolController;
use App\Http\Controllers\SectionController;
use App\Http\Controllers\SubjectController;
use Illuminate\Support\Facades\Route;

Route::put('school', [SchoolController::class, 'update'])->name('school.update');

Route::post('academic-years', [AcademicCalendarController::class, 'saveYear'])->name('academic-years.store');
Route::put('academic-years/{id}', [AcademicCalendarController::class, 'saveYear'])->whereNumber('id')->name('academic-years.update');
Route::delete('academic-years/{id}', [AcademicCalendarController::class, 'deleteYear'])->whereNumber('id')->name('academic-years.destroy');
Route::post('grading-periods', [AcademicCalendarController::class, 'savePeriod'])->name('grading-periods.store');
Route::put('grading-periods/{id}', [AcademicCalendarController::class, 'savePeriod'])->whereNumber('id')->name('grading-periods.update');
Route::delete('grading-periods/{id}', [AcademicCalendarController::class, 'deletePeriod'])->whereNumber('id')->name('grading-periods.destroy');

Route::post('sections', [SectionController::class, 'saveSection'])->name('sections.store');
Route::put('sections/{id}', [SectionController::class, 'saveSection'])->whereNumber('id')->name('sections.update');
Route::delete('sections/{id}', [SectionController::class, 'deleteSection'])->whereNumber('id')->name('sections.destroy');
Route::get('sections/{id}/roster', [SectionController::class, 'candidates'])->whereNumber('id')->name('sections.candidates');
Route::match(['put', 'patch'], 'sections/{id}/roster', [SectionController::class, 'updateRoster'])->whereNumber('id')->name('sections.roster');

Route::post('subjects', [SubjectController::class, 'saveSubject'])->name('subjects.store');
Route::put('subjects/{id}', [SubjectController::class, 'saveSubject'])->whereNumber('id')->name('subjects.update');
Route::patch('subjects/{subject}/sequence', [SubjectController::class, 'saveSequence'])->whereNumber('subject')->name('subjects.sequence');
Route::delete('subjects/{id}', [SubjectController::class, 'deleteSubject'])->whereNumber('id')->name('subjects.destroy');
Route::post('competencies', [SubjectController::class, 'saveCompetency'])->name('competencies.store');
Route::put('competencies/{id}', [SubjectController::class, 'saveCompetency'])->whereNumber('id')->name('competencies.update');
Route::delete('competencies/{id}', [SubjectController::class, 'deleteCompetency'])->whereNumber('id')->name('competencies.destroy');
