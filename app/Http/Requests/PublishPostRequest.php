<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class PublishPostRequest extends FormRequest
{
    private const FILE_TYPES = 'pdf,doc,docx,xls,xlsx,ppt,pptx,txt,jpg,jpeg,png';

    public function authorize(): bool
    {
        $user = $this->user();

        return $user && $user->school_id && $user->active && (
            $user->role === 'teacher' || ($user->role === 'admin' && $this->route('kind') === 'announcements')
        );
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $kind = $this->route('kind');
        $announcement = $kind === 'announcements';
        $quiz = $kind === 'quizzes';
        $destinations = $this->user()->role === 'admin' ? ['school', 'sections'] : ['all', 'sections'];

        return [
            'title' => 'required|string|max:150',
            'subject_id' => $announcement ? 'prohibited' : 'nullable|integer|min:1',
            'message' => [$announcement ? 'required' : 'nullable', 'string', 'max:5000'],
            'destination' => ['required', Rule::in($destinations)],
            'section_ids' => 'required_if:destination,sections|prohibited_unless:destination,sections|array|list',
            'section_ids.*' => 'required|integer|min:1|distinct',
            'audience' => $announcement ? 'required|in:students,parents,both' : 'prohibited',
            'files' => $quiz ? 'prohibited' : [$announcement ? 'sometimes' : 'required', 'array', 'list', 'max:3'],
            'files.*' => ['bail', 'required', 'file', 'max:2048', 'extensions:'.self::FILE_TYPES, 'mimes:'.self::FILE_TYPES],
            'questions' => $quiz ? 'required|array|list|min:1|max:20' : 'prohibited',
            'questions.*' => 'required|array:prompt,choices,answer',
            'questions.*.prompt' => 'required|string|max:500',
            'questions.*.choices' => 'required|array|list|between:2,4',
            'questions.*.choices.*' => 'required|string|max:200',
            'questions.*.answer' => 'required|integer|between:0,3',
        ];
    }

    /** @return array<int, callable> */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($this->route('kind') !== 'quizzes' || $validator->errors()->isNotEmpty()) {
                return;
            }

            foreach ($this->input('questions', []) as $index => $question) {
                $choices = $question['choices'];
                if (! isset($choices[$question['answer']]) || count(array_unique($choices)) !== count($choices)) {
                    $number = $index + 1;
                    $validator->errors()->add("questions.$index", "Use different choices and select a correct answer for question $number.");
                }
            }
        }];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'section_ids.required_if' => 'Select at least one section.',
            'files.required' => 'Attach at least one file for this topic.',
            'files.*.uploaded' => 'Choose a file up to 2 MB.',
            'files.*.max' => 'Each file must be 2 MB or smaller.',
            'files.*.mimes' => 'Attach a PDF, Office document, text file, JPG or PNG.',
            'files.*.extensions' => 'Attach a PDF, Office document, text file, JPG or PNG.',
            'questions.required' => 'Add at least one question.',
            'questions.*.answer.required' => 'Mark the correct answer for question :position.',
        ];
    }
}
